(function (root) {
  "use strict";

  var PK = root.PixelKit, G = root.SpriteGen;

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = text;
    return e;
  }
  function icon(name) { var i = el("i", "fa " + name); return i; }

  var TABS = [
    { id: "generate", icon: "fa-dice", label: "Generate" },
    { id: "outline", icon: "fa-circle-notch", label: "Outline" },
    { id: "shade", icon: "fa-adjust", label: "Shade" },
    { id: "palette", icon: "fa-palette", label: "Palette" },
    { id: "colors", icon: "fa-sliders-h", label: "Colors" },
    { id: "cleanup", icon: "fa-broom", label: "Clean up" }
  ];
  var LIGHTS = [[125, "↖"], [90, "↑"], [45, "↗"], [180, "←"], [0, "→"], [225, "↙"], [270, "↓"], [315, "↘"]];

  function SpriteSmart(editor) {
    this.editor = editor;
    this.app = editor.app;
    this.view = editor.spriteview;
    this.tab = "generate";
    this.gen = { id: "hero", group: "Characters", seed: 1 + Math.floor(Math.random() * 9999), size: 16, opts: {}, outline: "auto", tones: 2, dither: false, light: 125, palette: "", useColor: false, variants: [] };
    this.opt = {
      outline: { mode: "outer", color: "auto", diagonal: false, all: false },
      shade: { light: 125, tones: 2, strength: 100, dither: false, regions: "color", all: false },
      palette: { id: "pico8", dither: "none", reduce: 8, rampN: 7, rampShift: 100, all: false },
      colors: { hue: 0, saturation: 0, lightness: 0, contrast: 0, all: false },
      cleanup: { orphans: true, corners: true, all: true }
    };
    this.buildGroup();
    this.buildPanel();
  }

  SpriteSmart.prototype.t = function (s) { return this.app && this.app.translator ? this.app.translator.get(s) : s; };


  SpriteSmart.prototype.buildGroup = function () {
    var self = this, parent = document.getElementById("spritetooloptions");
    if (!parent) return;
    var g = el("div", "sprite-smart-group");
    g.id = "sprite-smart-group";
    var title = el("div", "sprite-smart-title");
    title.appendChild(icon("fa-magic"));
    title.appendChild(el("span", null, " " + this.t("Smart tools")));
    g.appendChild(title);
    TABS.forEach(function (tab) {
      var b = el("div", "spritetoolbutton sprite-smart-button");
      b.title = self.t(tab.label);
      b.appendChild(icon(tab.icon));
      b.appendChild(el("br"));
      b.appendChild(document.createTextNode(self.t(tab.label)));
      b.addEventListener("click", function () { self.open(tab.id); });
      g.appendChild(b);
    });
    parent.appendChild(g);
  };


  SpriteSmart.prototype.buildPanel = function () {
    var self = this, host = document.getElementById("spriteeditorcontainer");
    if (!host) return;
    var p = el("div", "sprite-smart-panel");
    p.id = "sprite-smart-panel";
    p.style.display = "none";
    var head = el("div", "sprite-smart-head");
    this.tabRow = el("div", "sprite-smart-tabs");
    TABS.forEach(function (tab) {
      var b = el("div", "sprite-smart-tab");
      b.appendChild(icon(tab.icon));
      b.appendChild(el("span", null, " " + self.t(tab.label)));
      b.dataset.tab = tab.id;
      b.addEventListener("click", function () { self.open(tab.id); });
      self.tabRow.appendChild(b);
    });
    head.appendChild(this.tabRow);
    var close = el("div", "sprite-smart-close");
    close.appendChild(icon("fa-times"));
    close.title = this.t("Close");
    close.addEventListener("click", function () { self.close(); });
    head.appendChild(close);
    p.appendChild(head);
    this.body = el("div", "sprite-smart-body");
    p.appendChild(this.body);
    this.status = el("div", "sprite-smart-status");
    p.appendChild(this.status);
    p.addEventListener("mousedown", function (e) { e.stopPropagation(); });
    p.addEventListener("wheel", function (e) { e.stopPropagation(); }, { passive: true });
    p.addEventListener("mousewheel", function (e) { e.stopPropagation(); });
    p.addEventListener("keydown", function (e) { e.stopPropagation(); });
    host.appendChild(p);
    this.panel = p;
  };

  SpriteSmart.prototype.open = function (tab) {
    this.tab = tab || this.tab;
    this.panel.style.display = "block";
    var self = this;
    Array.prototype.forEach.call(this.tabRow.childNodes, function (b) { b.classList.toggle("active", b.dataset.tab === self.tab); });
    this.setStatus("");
    this.build();
  };
  SpriteSmart.prototype.close = function () {
    this.panel.style.display = "none";
    this.stopAnim();
  };
  SpriteSmart.prototype.setStatus = function (text, error) {
    this.status.textContent = text || "";
    this.status.classList.toggle("error", !!error);
  };

  SpriteSmart.prototype.build = function () {
    this.stopAnim();
    this.body.textContent = "";
    switch (this.tab) {
      case "generate": this.buildGenerate(); break;
      case "outline": this.buildOutline(); break;
      case "shade": this.buildShade(); break;
      case "palette": this.buildPalette(); break;
      case "colors": this.buildColors(); break;
      case "cleanup": this.buildCleanup(); break;
    }
  };


  SpriteSmart.prototype.row = function (label, content) {
    var r = el("div", "sprite-smart-row");
    if (label) r.appendChild(el("label", null, this.t(label)));
    if (content) r.appendChild(content);
    return r;
  };
  SpriteSmart.prototype.select = function (values, value, onChange) {
    var s = el("select", "sprite-smart-select"), self = this;
    values.forEach(function (v) {
      var o = el("option", null, self.t(v.label || String(v.value)));
      o.value = String(v.value);
      if (String(v.value) === String(value)) o.selected = true;
      s.appendChild(o);
    });
    s.addEventListener("change", function () { onChange(s.value); });
    return s;
  };
  SpriteSmart.prototype.slider = function (min, max, value, onChange, fmt) {
    var w = el("div", "sprite-smart-slider"), i = el("input"), v = el("span", "value");
    i.type = "range"; i.min = min; i.max = max; i.value = value;
    v.textContent = fmt ? fmt(value) : value;
    i.addEventListener("input", function () { var n = Number(i.value); v.textContent = fmt ? fmt(n) : n; onChange(n); });
    w.appendChild(i);
    w.appendChild(v);
    return w;
  };
  SpriteSmart.prototype.check = function (label, value, onChange) {
    var l = el("label", "sprite-smart-check"), b = el("input");
    b.type = "checkbox";
    b.checked = !!value;
    b.addEventListener("change", function () { onChange(b.checked); });
    l.appendChild(b);
    l.appendChild(document.createTextNode(" " + this.t(label)));
    return l;
  };
  SpriteSmart.prototype.choice = function (options, value, onChange) {
    var row = el("div", "sprite-smart-choice"), self = this, buttons = [];
    options.forEach(function (o) {
      var b = el("div", "sprite-smart-choice-button" + (String(o[0]) === String(value) ? " selected" : ""), self.t(o[1]));
      if (o[2]) b.title = self.t(o[2]);
      b.addEventListener("click", function () {
        buttons.forEach(function (x) { x.classList.remove("selected"); });
        b.classList.add("selected");
        onChange(o[0]);
      });
      buttons.push(b);
      row.appendChild(b);
    });
    return row;
  };
  SpriteSmart.prototype.button = function (label, iconName, cls, onClick, title) {
    var b = el("div", "sprite-smart-action" + (cls ? " " + cls : ""));
    if (iconName) b.appendChild(icon(iconName));
    b.appendChild(document.createTextNode(" " + this.t(label)));
    if (title) b.title = this.t(title);
    b.addEventListener("click", onClick);
    return b;
  };

  function drawPix(canvas, pix, fit) {
    var c = canvas.getContext("2d"), W = canvas.width, H = canvas.height;
    c.imageSmoothingEnabled = false;
    for (var y = 0; y < H; y += 8) for (var x = 0; x < W; x += 8) { c.fillStyle = ((x + y) >> 3) & 1 ? "#3a4250" : "#2e3440"; c.fillRect(x, y, 8, 8); }
    if (!pix) return;
    var scale = fit || Math.max(1, Math.floor(Math.min(W / pix.w, H / pix.h)));
    var tmp = document.createElement("canvas");
    tmp.width = pix.w; tmp.height = pix.h;
    tmp.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(pix.data), pix.w, pix.h), 0, 0);
    var dw = pix.w * scale, dh = pix.h * scale;
    c.drawImage(tmp, Math.floor((W - dw) / 2), Math.floor((H - dh) / 2), dw, dh);
  }
  SpriteSmart.drawPix = drawPix;


  SpriteSmart.prototype.editable = function () {
    var ed = this.editor;
    if (!ed.selected_sprite || !this.view.sprite) { this.setStatus(this.t("Select a sprite first"), true); return false; }
    var file = "sprites/" + ed.selected_sprite + ".png";
    if (this.app.project.isLocked(file)) { this.setStatus(this.t("This sprite is being edited by someone else"), true); return false; }
    this.app.project.lockFile(file);
    return true;
  };

  SpriteSmart.prototype.region = function () {
    var v = this.view, s = v.sprite;
    if (this.editor.tool && this.editor.tool.selectiontool && v.selection) {
      var r = v.selection;
      return { x: r.x, y: r.y, w: r.w, h: r.h, selection: true };
    }
    return { x: 0, y: 0, w: s.width, h: s.height, selection: false };
  };

  SpriteSmart.prototype.framePix = function (frame, r) {
    var img = frame.getContext().getImageData(r.x, r.y, r.w, r.h);
    return { img: img, pix: new PK.Pix(r.w, r.h, img.data) };
  };

  SpriteSmart.prototype.apply = function (fn, all, message) {
    if (!this.editable()) return;
    this.finishTools();
    var sprite = this.view.sprite, r = this.region(), self = this, total = 0;
    if (!sprite.undo) sprite.undo = new Undo();
    if (sprite.undo.empty()) sprite.undo.pushState(sprite.clone());
    var frames = all ? sprite.frames : [this.view.getFrame()];
    frames.forEach(function (f) {
      var fp = self.framePix(f, r);
      var n = fn(fp.pix, f);
      if (typeof n === "number") total += n;
      f.getContext().putImageData(fp.img, r.x, r.y);
    });
    sprite.undo.pushState(sprite.clone());
    this.view.floating_selection = null;
    this.refreshEditor();
    this.setStatus(message ? message(total) : this.t("Done") + (r.selection ? " (" + this.t("selection") + ")" : ""));
  };

  SpriteSmart.prototype.finishTools = function () {
    var tool = this.editor.tool;
    if (tool && tool.deactivate) tool.deactivate();
  };

  SpriteSmart.prototype.refreshEditor = function () {
    var ed = this.editor;
    ed.spriteview.update();
    ed.spriteChanged();
    if (ed.animation_panel) ed.animation_panel.updateFrames();
    if (ed.auto_palette) ed.auto_palette.update();
  };

  SpriteSmart.prototype.currentPix = function () {
    if (!this.view.sprite) return null;
    var r = this.region();
    return this.framePix(this.view.getFrame(), r).pix.clone();
  };

  SpriteSmart.prototype.previewPair = function (fn) {
    var wrap = el("div", "sprite-smart-previews"), a = el("canvas"), b = el("canvas"), self = this;
    a.width = b.width = 140; a.height = b.height = 140;
    var la = el("div", "sprite-smart-preview"), lb = el("div", "sprite-smart-preview");
    la.appendChild(a); la.appendChild(el("span", null, this.t("Before")));
    lb.appendChild(b); lb.appendChild(el("span", null, this.t("After")));
    wrap.appendChild(la); wrap.appendChild(lb);
    var update = function () {
      var p = self.currentPix();
      drawPix(a, p);
      if (!p) { drawPix(b, null); return; }
      var q = p.clone();
      try { fn(q); } catch (e) { console.error(e); }
      drawPix(b, q);
    };
    return { root: wrap, update: update };
  };


  SpriteSmart.prototype.buildGenerate = function () {
    var self = this, g = this.gen, body = this.body;
    var groups = el("div", "sprite-smart-choice groups");
    G.GROUPS.forEach(function (name) {
      var b = el("div", "sprite-smart-choice-button" + (name === g.group ? " selected" : ""), self.t(name));
      b.addEventListener("click", function () {
        g.group = name;
        var first = Object.keys(G.GENERATORS).filter(function (k) { return G.GENERATORS[k].group === name; })[0];
        self.pickGenerator(first);
      });
      groups.appendChild(b);
    });
    body.appendChild(groups);

    var list = el("div", "sprite-smart-gens");
    Object.keys(G.GENERATORS).forEach(function (id) {
      var def = G.GENERATORS[id];
      if (def.group !== g.group) return;
      var b = el("div", "sprite-smart-gen" + (id === g.id ? " selected" : ""), self.t(def.label));
      b.addEventListener("click", function () { self.pickGenerator(id); });
      list.appendChild(b);
    });
    body.appendChild(list);

    var def = G.GENERATORS[g.id];
    var main = el("div", "sprite-smart-genmain");
    var big = el("canvas", "sprite-smart-big");
    big.width = 152; big.height = 152;
    this.bigCanvas = big;
    var left = el("div", "sprite-smart-genleft");
    left.appendChild(big);
    var seedRow = el("div", "sprite-smart-seed");
    var seed = el("input");
    seed.type = "number";
    seed.value = g.seed;
    seed.title = this.t("The same seed makes the same sprite");
    seed.addEventListener("change", function () { g.seed = Math.max(1, Math.floor(Number(seed.value) || 1)); self.renderGen(); });
    var dice = this.button("More", "fa-dice", "blue", function () { g.seed = 1 + Math.floor(Math.random() * 99999); seed.value = g.seed; self.renderGen(); }, "Six new variations");
    seedRow.appendChild(el("label", null, this.t("Seed")));
    seedRow.appendChild(seed);
    seedRow.appendChild(dice);
    this.seedInput = seed;
    left.appendChild(seedRow);
    main.appendChild(left);

    var variants = el("div", "sprite-smart-variants");
    this.variantBox = variants;
    main.appendChild(variants);
    body.appendChild(main);

    var opts = el("div", "sprite-smart-options");
    var sizes = def.sizes.map(function (s) { return { value: s, label: s + " x " + s }; });
    if (def.sizes.indexOf(g.size) < 0) g.size = def.size;
    opts.appendChild(this.row("Size", this.select(sizes, g.size, function (v) { g.size = Number(v); self.renderGen(); })));
    Object.keys(def.options || {}).forEach(function (key) {
      var o = def.options[key];
      var values = o.values.map(function (v) { return { value: v, label: v }; });
      if (g.opts[key] === undefined) g.opts[key] = o.values[0];
      opts.appendChild(self.row(o.label, self.select(values, g.opts[key], function (v) { g.opts[key] = v; self.renderGen(); })));
    });
    if (!def.tile) opts.appendChild(this.row("Outline", this.select([{ value: "auto", label: "dark" }, { value: "black", label: "black" }, { value: "none", label: "none" }], g.outline, function (v) { g.outline = v; self.renderGen(); })));
    if (!def.noShade && !def.tile) opts.appendChild(this.row("Shading", this.slider(0, 3, g.tones, function (v) { g.tones = v; self.renderGen(); })));
    var pals = [{ value: "", label: "free" }, { value: "@sprite", label: "this sprite's colours" }].concat(PK.PALETTE_ORDER.map(function (k) { return { value: k, label: PK.PALETTES[k].label }; }));
    opts.appendChild(this.row("Palette", this.select(pals, g.palette, function (v) { g.palette = v; self.renderGen(); })));
    var checks = el("div", "sprite-smart-checks");
    checks.appendChild(this.check("Dither", g.dither, function (v) { g.dither = v; self.renderGen(); }));
    checks.appendChild(this.check("Use my colour", g.useColor, function (v) { g.useColor = v; self.renderGen(); }));
    opts.appendChild(checks);
    if (!def.tile) opts.appendChild(this.row("Light", this.choice(LIGHTS.map(function (l) { return [l[0], l[1]]; }), g.light, function (v) { g.light = Number(v); self.renderGen(); })));
    body.appendChild(opts);

    var acts = el("div", "sprite-smart-actions");
    acts.appendChild(this.button("New sprite", "fa-plus-square", "primary", function () { self.genNewSprite(); }, "Adds it to your sprites"));
    acts.appendChild(this.button("Place here", "fa-vector-square", "", function () { self.genPlace(); }, "Pastes it into this sprite as a selection you can move"));
    acts.appendChild(this.button("Replace", "fa-sync-alt", "", function () { self.genReplace(); }, "This sprite becomes the generated one (with its frames)"));
    body.appendChild(acts);
    this.renderGen();
  };

  SpriteSmart.prototype.pickGenerator = function (id) {
    var def = G.GENERATORS[id];
    this.gen.id = id;
    this.gen.group = def.group;
    this.gen.opts = {};
    if (def.sizes.indexOf(this.gen.size) < 0) this.gen.size = def.size;
    this.build();
  };

  SpriteSmart.prototype.genOptions = function (seed) {
    var g = this.gen, o = { seed: seed, w: g.size, h: g.size, outline: g.outline, tones: g.tones, dither: g.dither, light: g.light };
    for (var k in g.opts) o[k] = g.opts[k];
    if (g.useColor && this.editor.color) o.color = PK.rgb(this.editor.color);
    if (g.palette === "@sprite") {
      var p = this.currentPix(), cols = p ? PK.colorsOf(p, 32) : [];
      if (cols.length >= 2) o.palette = cols;
    } else if (g.palette) o.palette = g.palette;
    return o;
  };

  SpriteSmart.prototype.renderGen = function () {
    var self = this, g = this.gen;
    this.stopAnim();
    this.variantBox.textContent = "";
    g.variants = [];
    for (var i = 0; i < 6; i++) {
      var seed = g.seed + i * 7919, res;
      try { res = G.generate(g.id, this.genOptions(seed)); } catch (e) { this.setStatus(String(e.message || e), true); console.error(e); return; }
      g.variants.push({ seed: seed, res: res });
      var c = el("canvas", "sprite-smart-variant" + (i === 0 ? " selected" : ""));
      c.width = 64; c.height = 64;
      drawPix(c, res.frames[0]);
      (function (k, canvas) {
        canvas.addEventListener("click", function () {
          Array.prototype.forEach.call(self.variantBox.childNodes, function (x) { x.classList.remove("selected"); });
          canvas.classList.add("selected");
          self.chosen = k;
          self.animate();
        });
      })(i, c);
      this.variantBox.appendChild(c);
    }
    this.chosen = 0;
    this.animate();
    var def = G.GENERATORS[g.id], res0 = g.variants[0].res;
    this.setStatus(this.t(def.label) + " · " + g.size + " x " + g.size + (res0.frames.length > 1 ? " · " + res0.frames.length + " " + this.t("frames") : "") + (def.tile ? " · " + this.t("tiles seamlessly") : ""));
  };

  SpriteSmart.prototype.animate = function () {
    var self = this, v = this.gen.variants[this.chosen || 0];
    this.stopAnim();
    if (!v) return;
    var f = 0, frames = v.res.frames;
    var tile = v.res.tile;
    function draw() {
      var p = frames[f % frames.length];
      if (tile) {
        var t = new PK.Pix(p.w * 2, p.h * 2);
        t.blit(p, 0, 0); t.blit(p, p.w, 0); t.blit(p, 0, p.h); t.blit(p, p.w, p.h);
        drawPix(self.bigCanvas, t);
      } else drawPix(self.bigCanvas, p);
      f++;
    }
    draw();
    if (frames.length > 1) this.timer = setInterval(draw, 1000 / (v.res.fps || 6));
  };
  SpriteSmart.prototype.stopAnim = function () { if (this.timer) { clearInterval(this.timer); this.timer = null; } };

  SpriteSmart.prototype.chosenResult = function () {
    var v = this.gen.variants[this.chosen || 0];
    return v ? v.res : null;
  };

  function framesToSprite(res, sprite) {
    var w = res.frames[0].w, h = res.frames[0].h;
    sprite.width = w;
    sprite.height = h;
    sprite.frames = res.frames.map(function (p) {
      var f = new SpriteFrame(sprite, w, h);
      f.getContext().putImageData(new ImageData(new Uint8ClampedArray(p.data), w, h), 0, 0);
      return f;
    });
    sprite.current_frame = 0;
    sprite.fps = res.fps || 5;
  }

  SpriteSmart.prototype.genNewSprite = function () {
    var res = this.chosenResult(), ed = this.editor, self = this;
    if (!res || !this.app.project) return;
    this.finishTools();
    var base = G.GENERATORS[this.gen.id].label.toLowerCase().replace(/[^a-z0-9]+/g, "");
    var name = ed.findNewFilename(base, "getSprite");
    ed.checkSave(true, function () {
      var sprite = self.app.project.createSprite(res.frames[0].w, res.frames[0].h, name);
      framesToSprite(res, sprite);
      ed.spriteview.setSprite(sprite);
      ed.animation_panel.spriteChanged();
      ed.spriteview.update();
      ed.setSelectedItem(sprite.name);
      ed.spriteview.editable = true;
      ed.saveSprite(function () {
        ed.rebuildList();
        self.setStatus(self.t("Made a new sprite:") + " " + sprite.name);
      });
    });
  };

  SpriteSmart.prototype.genReplace = function () {
    var res = this.chosenResult();
    if (!res || !this.editable()) return;
    this.finishTools();
    var sprite = this.view.sprite, ed = this.editor;
    if (!sprite.undo) sprite.undo = new Undo();
    if (sprite.undo.empty()) sprite.undo.pushState(sprite.clone());
    var tmp = new Sprite(res.frames[0].w, res.frames[0].h);
    framesToSprite(res, tmp);
    sprite.copyFrom(tmp);
    sprite.fps = res.fps || sprite.fps;
    sprite.undo.pushState(sprite.clone());
    this.view.selection = null;
    ed.currentSpriteUpdated();
    ed.animation_panel.spriteChanged();
    ed.spriteChanged();
    this.setStatus(this.t("Replaced with the generated sprite"));
  };

  SpriteSmart.prototype.genPlace = function () {
    var res = this.chosenResult();
    if (!res || !this.editable()) return;
    var p = res.frames[0], ed = this.editor, frame = new Sprite(p.w, p.h);
    frame.frames[0].getContext().putImageData(new ImageData(new Uint8ClampedArray(p.data), p.w, p.h), 0, 0);
    frame.partial = true;
    ed.clipboard = frame;
    var v = this.view;
    v.mouse_x = Math.max(0, Math.floor((v.sprite.width - p.w) / 2));
    v.mouse_y = Math.max(0, Math.floor((v.sprite.height - p.h) / 2));
    ed.paste();
    this.setStatus(this.t("Placed as a selection: drag it where you want it"));
  };


  SpriteSmart.prototype.buildOutline = function () {
    var self = this, o = this.opt.outline;
    var fn = function (pix) { return PK.outline(pix, { mode: o.mode, color: o.color === "current" ? (self.editor.color || "#000") : o.color, diagonal: o.diagonal }); };
    var pv = this.previewPair(fn);
    this.body.appendChild(pv.root);
    this.body.appendChild(this.row("Where", this.choice([["outer", "Outside"], ["inner", "Inside"], ["remove", "Remove", "peels one pixel off the edge"]], o.mode, function (v) { o.mode = v; pv.update(); })));
    this.body.appendChild(this.row("Colour", this.choice([["auto", "Dark", "a darker shade of whatever it touches"], ["current", "Current"], ["black", "Black"]], o.color, function (v) { o.color = v; pv.update(); })));
    this.body.appendChild(this.check("Corners too (8 neighbours)", o.diagonal, function (v) { o.diagonal = v; pv.update(); }));
    this.body.appendChild(this.check("All frames", o.all, function (v) { o.all = v; }));
    this.body.appendChild(this.actionRow("Apply", function () { self.apply(fn, o.all, function (n) { return self.t("Changed") + " " + n + " " + self.t("pixels"); }); pv.update(); }));
    pv.update();
  };

  SpriteSmart.prototype.buildShade = function () {
    var self = this, o = this.opt.shade;
    var fn = function (pix) { PK.autoShade(pix, { light: o.light, tones: o.tones, strength: o.strength / 100, dither: o.dither, regions: o.regions }); };
    var pv = this.previewPair(fn);
    this.body.appendChild(pv.root);
    this.body.appendChild(el("div", "sprite-smart-hint", this.t("Draw in flat colours, then shade: each area rounds out, lit from the side you choose, along its own colour's ramp.")));
    this.body.appendChild(this.row("Light", this.choice(LIGHTS.map(function (l) { return [l[0], l[1]]; }), o.light, function (v) { o.light = Number(v); pv.update(); })));
    this.body.appendChild(this.row("Tones", this.slider(1, 4, o.tones, function (v) { o.tones = v; pv.update(); })));
    this.body.appendChild(this.row("Strength", this.slider(10, 150, o.strength, function (v) { o.strength = v; pv.update(); }, function (v) { return v + "%"; })));
    this.body.appendChild(this.row("Round", this.choice([["color", "Each colour"], ["shape", "Whole shape"]], o.regions, function (v) { o.regions = v; pv.update(); })));
    this.body.appendChild(this.check("Dither between tones", o.dither, function (v) { o.dither = v; pv.update(); }));
    this.body.appendChild(this.check("All frames", o.all, function (v) { o.all = v; }));
    this.body.appendChild(this.actionRow("Apply", function () { self.apply(fn, o.all); pv.update(); }));
    pv.update();
  };

  SpriteSmart.prototype.buildColors = function () {
    var self = this, o = this.opt.colors;
    var fn = function (pix) { PK.adjust(pix, o); };
    var pv = this.previewPair(fn);
    this.body.appendChild(pv.root);
    var pct = function (v) { return (v > 0 ? "+" : "") + v; };
    this.body.appendChild(this.row("Hue", this.slider(-180, 180, o.hue, function (v) { o.hue = v; pv.update(); }, function (v) { return pct(v) + "°"; })));
    this.body.appendChild(this.row("Saturation", this.slider(-100, 100, o.saturation, function (v) { o.saturation = v; pv.update(); }, pct)));
    this.body.appendChild(this.row("Lightness", this.slider(-100, 100, o.lightness, function (v) { o.lightness = v; pv.update(); }, pct)));
    this.body.appendChild(this.row("Contrast", this.slider(-100, 100, o.contrast, function (v) { o.contrast = v; pv.update(); }, pct)));
    this.body.appendChild(this.check("All frames", o.all, function (v) { o.all = v; }));
    var acts = this.actionRow("Apply", function () { self.apply(fn, o.all); pv.update(); });
    acts.appendChild(this.button("Reset", "fa-undo", "", function () { o.hue = o.saturation = o.lightness = o.contrast = 0; self.build(); }));
    this.body.appendChild(acts);
    pv.update();
  };

  SpriteSmart.prototype.buildCleanup = function () {
    var self = this, o = this.opt.cleanup;
    var fn = function (pix) { return PK.cleanup(pix, { orphans: o.orphans, corners: o.corners }); };
    var pv = this.previewPair(fn);
    this.body.appendChild(pv.root);
    this.body.appendChild(this.check("Stray single pixels", o.orphans, function (v) { o.orphans = v; pv.update(); }));
    this.body.appendChild(this.check("Doubled corners in thin lines", o.corners, function (v) { o.corners = v; pv.update(); }));
    this.body.appendChild(this.check("All frames", o.all, function (v) { o.all = v; }));
    var acts = this.actionRow("Clean up", function () { self.apply(fn, o.all, function (n) { return n ? self.t("Removed") + " " + n + " " + self.t("pixels") : self.t("Nothing to clean"); }); pv.update(); });
    acts.appendChild(this.button("Crop to content", "fa-crop-alt", "", function () { self.cropToContent(); }, "Shrinks the sprite to the smallest box that holds every frame"));
    this.body.appendChild(acts);
    pv.update();
  };

  SpriteSmart.prototype.actionRow = function (label, onClick) {
    var acts = el("div", "sprite-smart-actions");
    acts.appendChild(this.button(label, "fa-check", "primary", onClick));
    return acts;
  };

  SpriteSmart.prototype.cropToContent = function () {
    if (!this.editable()) return;
    var sprite = this.view.sprite, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
    sprite.frames.forEach(function (f) {
      var d = f.getContext().getImageData(0, 0, sprite.width, sprite.height).data;
      for (var y = 0; y < sprite.height; y++) for (var x = 0; x < sprite.width; x++) {
        if (d[(y * sprite.width + x) * 4 + 3] < 8) continue;
        if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y;
      }
    });
    if (x1 < 0) { this.setStatus(this.t("The sprite is empty"), true); return; }
    var w = x1 - x0 + 1, h = y1 - y0 + 1;
    if (w === sprite.width && h === sprite.height) { this.setStatus(this.t("Nothing to crop")); return; }
    this.finishTools();
    if (!sprite.undo) sprite.undo = new Undo();
    if (sprite.undo.empty()) sprite.undo.pushState(sprite.clone());
    var tmp = new Sprite(w, h);
    tmp.frames = sprite.frames.map(function (f) {
      var nf = new SpriteFrame(tmp, w, h);
      nf.getContext().drawImage(f.getCanvas(), -x0, -y0);
      return nf;
    });
    sprite.copyFrom(tmp);
    sprite.undo.pushState(sprite.clone());
    this.view.selection = null;
    this.editor.currentSpriteUpdated();
    this.editor.spriteChanged();
    this.setStatus(this.t("Cropped to") + " " + w + " x " + h);
  };


  SpriteSmart.prototype.buildPalette = function () {
    var self = this, o = this.opt.palette, body = this.body;
    var list = el("div", "sprite-smart-palettes");
    PK.PALETTE_ORDER.forEach(function (id) {
      var pal = PK.PALETTES[id];
      var r = el("div", "sprite-smart-palette" + (id === o.id ? " selected" : ""));
      r.appendChild(el("div", "name", pal.label + " (" + pal.colors.length + ")"));
      var sw = el("div", "swatches");
      pal.colors.forEach(function (c) {
        var s = el("div", "swatch");
        s.style.background = PK.hex(c);
        s.title = PK.hex(c);
        sw.appendChild(s);
      });
      r.appendChild(sw);
      r.addEventListener("click", function () { o.id = id; self.build(); });
      list.appendChild(r);
    });
    body.appendChild(list);
    var pal = PK.PALETTES[o.id];
    var acts = el("div", "sprite-smart-actions");
    acts.appendChild(this.button("Use as palette", "fa-lock", "primary", function () { self.setPalette(pal.colors); self.setStatus(pal.label + " " + self.t("is the palette now (locked)")); }, "Puts these colours in the palette box and locks it"));
    acts.appendChild(this.button("Convert sprite", "fa-exchange-alt", "", function () { self.apply(function (pix) { PK.quantize(pix, pal.colors, { dither: o.dither }); }, o.all); }, "Every pixel takes the nearest colour of this palette"));
    body.appendChild(acts);
    body.appendChild(this.row("Dither", this.choice([["none", "None"], ["bayer", "Ordered"], ["floyd", "Diffusion"]], o.dither, function (v) { o.dither = v; })));
    body.appendChild(this.check("All frames", o.all, function (v) { o.all = v; }));

    body.appendChild(el("div", "sprite-smart-section", this.t("Fewer colours")));
    var red = el("div", "sprite-smart-actions");
    body.appendChild(this.row("Colours", this.slider(2, 32, o.reduce, function (v) { o.reduce = v; })));
    red.appendChild(this.button("Reduce", "fa-compress-alt", "", function () {
      self.apply(function (pix) {
        var cols = PK.reducePalette(pix, o.reduce);
        if (cols.length) PK.quantize(pix, cols, { dither: o.dither });
        return cols.length;
      }, o.all, function (n) { return self.t("Down to") + " " + o.reduce + " " + self.t("colours"); });
    }, "Keeps the most important colours and maps the rest to them"));
    red.appendChild(this.button("Sprite's colours as palette", "fa-eye-dropper", "", function () {
      var p = self.currentPix();
      if (p) { var cols = PK.colorsOf(p, 32); self.setPalette(cols); self.setStatus(cols.length + " " + self.t("colours in the palette (locked)")); }
    }));
    body.appendChild(red);

    body.appendChild(el("div", "sprite-smart-section", this.t("Ramp from the current colour")));
    var ramp = el("div", "sprite-smart-ramp");
    var drawRamp = function () {
      ramp.textContent = "";
      var cols = PK.ramp(PK.rgb(self.editor.color || "#4488cc"), o.rampN, { hueShift: o.rampShift / 100 });
      cols.forEach(function (c) {
        var s = el("div", "swatch");
        s.style.background = PK.hex(c);
        s.title = PK.hex(c) + " · " + self.t("click to pick");
        s.addEventListener("click", function () { self.editor.colorpicker.colorPicked(c); });
        ramp.appendChild(s);
      });
      self.rampColors = cols;
    };
    body.appendChild(ramp);
    body.appendChild(this.row("Shades", this.slider(3, 11, o.rampN, function (v) { o.rampN = v; drawRamp(); })));
    body.appendChild(this.row("Hue shift", this.slider(0, 200, o.rampShift, function (v) { o.rampShift = v; drawRamp(); }, function (v) { return v + "%"; })));
    var ra = el("div", "sprite-smart-actions");
    ra.appendChild(this.button("Add to palette", "fa-plus", "", function () {
      var cur = self.paletteColors();
      self.setPalette(cur.concat(self.rampColors || []));
      self.setStatus(self.t("Ramp added to the palette (locked)"));
    }));
    ra.appendChild(this.button("Refresh", "fa-sync-alt", "", drawRamp, "Uses the colour picked now"));
    body.appendChild(ra);
    drawRamp();
  };

  SpriteSmart.prototype.paletteColors = function () {
    var ap = this.editor.auto_palette, out = [];
    if (!ap || !ap.list) return out;
    Array.prototype.forEach.call(ap.list.childNodes, function (d) { out.push(PK.rgb(d.style.background)); });
    return out;
  };

  SpriteSmart.prototype.setPalette = function (colors) {
    var ap = this.editor.auto_palette;
    if (!ap || !ap.list) return;
    ap.locked = true;
    if (ap.lock) {
      ap.lock.classList.add("locked", "fa-lock");
      ap.lock.classList.remove("fa-lock-open");
      ap.lock.title = this.t("Unlock palette");
    }
    ap.list.innerHTML = "";
    ap.palette = {};
    var seen = {};
    colors.forEach(function (c) {
      var rgb = "rgb(" + c[0] + "," + c[1] + "," + c[2] + ")";
      if (seen[rgb]) return;
      seen[rgb] = true;
      var d = document.createElement("div");
      d.style.background = rgb;
      d.addEventListener("click", function () { ap.setColor({ color: (c[0] << 16) + (c[1] << 8) + c[2] }); });
      ap.list.appendChild(d);
      ap.palette[rgb] = d;
    });
  };

  root.SpriteSmart = SpriteSmart;
})(typeof window !== "undefined" ? window : globalThis);

