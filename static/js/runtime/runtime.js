var arrayBufferToBase64, loadFile, loadLameJSLib, loadWaveFileLib, saveFile, writeProjectFile;

this.PageStorage = (function() {
  var err;
  try {
    return window.localStorage;
  } catch (error) {
    err = error;
    return null;
  }
})();

this.PageKey = function(name) {
  var err, path;
  path = "";
  try {
    path = window.location.pathname || "";
    while (path.length > 1 && path.endsWith("/")) {
      path = path.substring(0, path.length - 1);
    }
  } catch (error) {
    err = error;
  }
  return name + ":" + path;
};

this.Runtime = (function() {
  function Runtime(url1, sources, resources, listener) {
    var err, t, v;
    this.url = url1;
    this.sources = sources;
    this.resources = resources;
    this.listener = listener;
    this.screen = new Screen(this);
    this.audio = new AudioCore(this);
    this.keyboard = new Keyboard();
    this.gamepad = new Gamepad();
    this.asset_manager = new AssetManager(this);
    this.html_pages = new HtmlPages(this);
    this.sprites = {};
    this.maps = {};
    this.sounds = {};
    this.music = {};
    this.assets = {};
    this.touch = {
      touching: 0,
      x: 0,
      y: 0,
      press: 0,
      release: 0,
      touches: []
    };
    this.mouse = this.screen.mouse;
    this.frame_rate_override = null;
    this.tick_rate_override = null;
    try {
      v = PageStorage.getItem(PageKey("ms_frame_rate"));
      if (v === "60" || v === "120" || v === "240" || v === "auto") {
        this.frame_rate_override = v;
      }
      t = PageStorage.getItem(PageKey("ms_tick_mode"));
      if (t === "60" || t === "120" || t === "240" || t === "auto") {
        this.tick_rate_override = t;
      }
    } catch (error) {
      err = error;
    }
    this.previous_init = null;
    this.random = new Random(0);
    this.orientation = window.ms_orientation;
    this.aspect = window.aspect;
    this.report_errors = true;
    this.log = (function(_this) {
      return function(text) {
        return _this.listener.log(text);
      };
    })(this);
    this.update_memory = {};
    this.time_machine = new TimeMachine(this);
    this.createDropFeature();
    window.ms_async_load = false;
    this.connections = [];
  }

  Runtime.prototype.hasPerfMonitor = function() {
    if (!((window.DevOverlay != null) && (window.FrameStats != null))) {
      return false;
    }
    if ((this.sources != null) && typeof this.sources["lib-builtin-perfmon"] === "string") {
      return true;
    }
    return this.frozenTiber();
  };

  Runtime.prototype.frozenTiber = function() {
    var ref, ref1, ref2, ref3, ref4, ref5;
    return ((ref = this.vm) != null ? (ref1 = ref.runner) != null ? (ref2 = ref1.engine) != null ? (ref3 = ref2._engine) != null ? (ref4 = ref3.GLOBALS) != null ? (ref5 = ref4.Tiber) != null ? ref5.version : void 0 : void 0 : void 0 : void 0 : void 0 : void 0) === "1.1";
  };

  Runtime.prototype.monitorInterface = function() {
    var monitor, reading;
    monitor = (function(_this) {
      return function() {
        if (!_this.hasPerfMonitor()) {
          return null;
        }
        return _this.dev != null ? _this.dev : _this.dev = new DevOverlay(_this);
      };
    })(this);
    reading = (function(_this) {
      return function(name) {
        var m, r, v;
        m = monitor();
        if (m == null) {
          return 0;
        }
        r = m.read();
        v = r[name];
        if (typeof v === "number" && isFinite(v)) {
          return Math.round(v * 100) / 100;
        } else {
          return 0;
        }
      };
    })(this);
    return {
      show: (function(_this) {
        return function() {
          var ref;
          if ((ref = monitor()) != null) {
            ref.toggle(true);
          }
          return 0;
        };
      })(this),
      hide: (function(_this) {
        return function() {
          var ref;
          if ((ref = monitor()) != null) {
            ref.toggle(false);
          }
          return 0;
        };
      })(this),
      toggle: (function(_this) {
        return function() {
          var ref;
          if ((ref = monitor()) != null) {
            ref.toggle();
          }
          return 0;
        };
      })(this),
      visible: (function(_this) {
        return function() {
          var ref;
          if ((ref = monitor()) != null ? ref.visible : void 0) {
            return 1;
          } else {
            return 0;
          }
        };
      })(this),
      fps: (function(_this) {
        return function() {
          return reading("fps");
        };
      })(this),
      low: (function(_this) {
        return function() {
          return reading("low");
        };
      })(this),
      screen: (function(_this) {
        return function() {
          return reading("screenHz");
        };
      })(this),
      dropped: (function(_this) {
        return function() {
          return reading("dropped");
        };
      })(this),
      frame: (function(_this) {
        return function() {
          return reading("frameMs");
        };
      })(this),
      work: (function(_this) {
        return function() {
          return reading("work");
        };
      })(this),
      on: (function(_this) {
        return function() {
          if (_this.hasPerfMonitor()) {
            return 1;
          } else {
            return 0;
          }
        };
      })(this),
      useKey: (function(_this) {
        return function(name) {
          var ref;
          if ((ref = monitor()) != null) {
            ref.useKey(name);
          }
          return 0;
        };
      })(this),
      note: (function(_this) {
        return function(name, value) {
          if (_this.monitor_notes == null) {
            _this.monitor_notes = {};
          }
          name = String(name);
          if ((value == null) && name.indexOf("=") > 0) {
            value = name.slice(name.indexOf("=") + 1);
            name = name.slice(0, name.indexOf("="));
          }
          if (value != null) {
            _this.monitor_notes[name] = value;
          } else {
            delete _this.monitor_notes[name];
          }
          return 0;
        };
      })(this)
    };
  };

  Runtime.prototype.addConnection = function(connection) {
    return this.connections.push(connection);
  };

  Runtime.prototype.updateSource = function(file, src, reinit) {
    var err, init;
    if (reinit == null) {
      reinit = false;
    }
    if (this.vm == null) {
      return false;
    }
    if (src === this.update_memory[file]) {
      return false;
    }
    this.update_memory[file] = src;
    this.audio.cancelBeeps();
    this.screen.clear();
    try {
      this.vm.run(src, 3000, file);
      this.listener.postMessage({
        name: "compile_success",
        file: file
      });
      this.reportWarnings();
      if (this.vm.error_info != null) {
        err = this.vm.error_info;
        err.type = "init";
        err.file = file;
        this.reportErrorOnce(err);
        return false;
      } else {
        this.last_reported_error = null;
      }
      if (this.vm.runner.getFunctionSource != null) {
        init = this.vm.runner.getFunctionSource("init");
        if ((init != null) && init !== this.previous_init && reinit) {
          this.previous_init = init;
          this.callInitAndReport();
        }
      } else if (reinit) {
        this.callInitAndReport();
      }
      return true;
    } catch (error) {
      err = error;
      if (this.report_errors) {
        console.error(err);
        err.file = file;
        this.reportErrorOnce(err);
        return false;
      }
    }
  };

  Runtime.prototype.reportErrorOnce = function(err) {
    var key;
    key = err.file + "|" + err.line + "|" + err.error;
    if (key === this.last_reported_error) {
      return;
    }
    this.last_reported_error = key;
    return this.listener.reportError(err);
  };

  Runtime.prototype.callInitAndReport = function() {
    var err;
    this.vm.call("init");
    if (this.vm.error_info != null) {
      err = this.vm.error_info;
      err.type = "init";
      this.reportErrorOnce(err);
    }
    this.reportWarnings();
  };

  Runtime.prototype.start = function() {
    var a, i, j, key, l, len1, len2, len3, len4, len5, m, name, o, p, q, ref, ref1, ref2, ref3, ref4, ref5, s, value;
    if (window.ms_async_load) {
      this.startReady();
    }
    ref = this.resources.images;
    for (j = 0, len1 = ref.length; j < len1; j++) {
      i = ref[j];
      s = LoadSprite(this.url + "sprites/" + i.file + "?v=" + i.version, i.properties, (function(_this) {
        return function() {
          _this.updateMaps();
          return _this.checkStartReady();
        };
      })(this));
      name = i.file.split(".")[0].replace(/-/g, "/");
      s.name = name;
      this.sprites[name] = s;
    }
    if (Array.isArray(this.resources.maps)) {
      ref1 = this.resources.maps;
      for (l = 0, len2 = ref1.length; l < len2; l++) {
        m = ref1[l];
        name = m.file.split(".")[0].replace(/-/g, "/");
        this.maps[name] = LoadMap(this.url + ("maps/" + m.file + "?v=" + m.version), (function(_this) {
          return function() {
            return _this.checkStartReady();
          };
        })(this));
        this.maps[name].name = name;
      }
    } else if (this.resources.maps != null) {
      if (window.player == null) {
        window.player = this.listener;
      }
      ref2 = this.resources.maps;
      for (key in ref2) {
        value = ref2[key];
        this.updateMap(key, 0, value);
      }
    }
    ref3 = this.resources.sounds;
    for (o = 0, len3 = ref3.length; o < len3; o++) {
      s = ref3[o];
      name = s.file.split(".")[0];
      s = new Sound(this.audio, this.url + "sounds/" + s.file + "?v=" + s.version);
      s.name = name;
      this.sounds[name] = s;
    }
    ref4 = this.resources.music;
    for (p = 0, len4 = ref4.length; p < len4; p++) {
      m = ref4[p];
      name = m.file.split(".")[0];
      m = new Music(this.audio, this.url + "music/" + m.file + "?v=" + m.version);
      m.name = name;
      this.music[name] = m;
    }
    ref5 = this.resources.assets;
    for (q = 0, len5 = ref5.length; q < len5; q++) {
      a = ref5[q];
      name = a.file.split(".")[0];
      name = name.replace(/-/g, "/");
      a.name = name;
      this.assets[name] = a;
    }
  };

  Runtime.prototype.checkStartReady = function() {
    var count, key, progress, ready, ref, ref1, value;
    count = 0;
    ready = 0;
    ref = this.sprites;
    for (key in ref) {
      value = ref[key];
      count += 1;
      if (value.ready) {
        ready += 1;
      }
    }
    ref1 = this.maps;
    for (key in ref1) {
      value = ref1[key];
      count += 1;
      if (value.ready) {
        ready += 1;
      }
    }
    if (ready < count) {
      if ((this.loading_bar_time == null) || Date.now() > this.loading_bar_time + 16) {
        this.loading_bar_time = Date.now();
        if (this.screen.fillRect != null) {
          this.screen.clear();
          this.screen.drawRect(0, 0, 100, 10, "#DDD");
          progress = ready / count;
          this.screen.fillRect(-(1 - progress) * 48, 0, progress * 96, 6, "#DDD");
        }
        if (window.ms_async_load && (this.vm != null)) {
          this.vm.context.global.system.loading = Math.floor(ready / count * 100);
        }
      }
      if (!window.ms_async_load) {
        return;
      }
    } else {
      if (window.ms_async_load && (this.vm != null)) {
        this.vm.context.global.system.loading = 100;
      }
    }
    if (!this.started) {
      return this.startReady();
    }
  };

  Runtime.prototype.startReady = function() {
    var file, global, init, j, l, len1, len2, lib, meta, names, namespace, ref, ref1;
    this.started = true;
    meta = {
      print: (function(_this) {
        return function(text) {
          if ((typeof text === "object" || typeof text === "function") && (_this.vm != null)) {
            text = _this.vm.runner.toString(text);
          }
          return _this.listener.log(text);
        };
      })(this)
    };
    global = {
      screen: this.screen.getInterface(),
      audio: this.audio.getInterface(),
      keyboard: this.keyboard.keyboard,
      gamepad: this.gamepad.status,
      sprites: this.sprites,
      sounds: this.sounds,
      music: this.music,
      assets: this.assets,
      asset_manager: this.asset_manager.getInterface(),
      maps: this.maps,
      touch: this.touch,
      mouse: this.mouse,
      fonts: window.fonts,
      Sound: Sound.createSoundClass(this.audio),
      Image: msImage,
      Sprite: Sprite,
      Map: MicroMap
    };
    this.platform = new Platform(this);
    global.platform = this.platform.getInterface();
    global.html = this.html_pages.getInterface();
    if (window.graphics === "M3D") {
      global.M3D = M3D;
      M3D.runtime = this;
    } else if (window.graphics === "M2D") {
      global.M2D = M2D;
      M2D.runtime = this;
    } else if (window.graphics.toLowerCase().startsWith("pixi")) {
      global.PIXI = PIXI;
      PIXI.runtime = this;
    } else if (window.graphics.toLowerCase().startsWith("babylon")) {
      global.BABYLON = BABYLON;
      BABYLON.runtime = this;
    }
    ref = window.ms_libs;
    for (j = 0, len1 = ref.length; j < len1; j++) {
      lib = ref[j];
      lib = lib.split("_")[0];
      switch (lib) {
        case "matterjs":
          global.Matter = Matter;
          break;
        case "cannonjs":
          global.CANNON = CANNON;
      }
    }
    namespace = location.pathname;
    this.vm = new MicroVM(meta, global, namespace, location.hash === "#transpiler");
    this.vm.storage_error = (function(_this) {
      return function(text) {
        var err;
        try {
          return _this.listener.log(text);
        } catch (error) {
          err = error;
        }
      };
    })(this);
    this.vm.context.meta.getSource = (function(_this) {
      return function(name) {
        if (typeof _this.sources[name] === "string") {
          return _this.sources[name];
        } else {
          return void 0;
        }
      };
    })(this);
    this.vm.context.meta.sourceNames = (function(_this) {
      return function() {
        return Object.keys(_this.sources);
      };
    })(this);
    if (window.ms_use_server) {
      this.vm.context.global.ServerConnection = MPServerConnection;
    }
    this.vm.context.global.system.pause = (function(_this) {
      return function() {
        return _this.listener.codePaused();
      };
    })(this);
    this.vm.context.global.system.exit = (function(_this) {
      return function() {
        return _this.exit();
      };
    })(this);
    if (!window.ms_async_load) {
      this.vm.context.global.system.loading = 100;
    }
    this.vm.context.global.system.monitor = this.monitorInterface();
    this.vm.context.global.system.disable_autofullscreen = 0;
    this.vm.context.global.system.file = System.file;
    this.vm.context.global.system.javascript = System.javascript;
    if (window.ms_in_editor) {
      this.vm.context.global.system.project = new ProjectInterface(this)["interface"];
    }
    System.runtime = this;
    names = Object.keys(this.sources);
    ref1 = names.filter(function(n) {
      return n.startsWith("lib-");
    }).concat(names.filter(function(n) {
      return !n.startsWith("lib-");
    }));
    for (l = 0, len2 = ref1.length; l < len2; l++) {
      file = ref1[l];
      this.updateSource(file, this.sources[file], false);
    }
    if (this.vm.runner.getFunctionSource != null) {
      init = this.vm.runner.getFunctionSource("init");
      if (init != null) {
        this.previous_init = init;
        this.callInitAndReport();
      }
    } else {
      this.callInitAndReport();
    }
    this.dt = 1000 / 60;
    this.last_time = null;
    this.current_frame = 0;
    this.floating_frame = 0;
    requestAnimationFrame((function(_this) {
      return function() {
        return _this.timer();
      };
    })(this));
    this.screen.startControl();
    return this.listener.postMessage({
      name: "started"
    });
  };

  Runtime.prototype.updateMaps = function() {
    var key, map, ref;
    ref = this.maps;
    for (key in ref) {
      map = ref[key];
      map.needs_update = true;
    }
  };

  Runtime.prototype.runCommand = function(command, callback) {
    var err, res, warnings;
    try {
      warnings = this.vm.context.warnings;
      this.vm.clearWarnings();
      res = this.vm.run(command, void 0, void 0, callback);
      this.reportWarnings();
      this.vm.context.warnings = warnings;
      if (this.vm.error_info != null) {
        err = this.vm.error_info;
        err.type = "exec";
        this.listener.reportError(err);
      }
      this.watchStep();
      if (callback == null) {
        return res;
      } else if (res != null) {
        callback(res);
      }
      return null;
    } catch (error) {
      err = error;
      return this.listener.reportError(err);
    }
  };

  Runtime.prototype.projectFileUpdated = function(type, file, version, data, properties) {
    switch (type) {
      case "sprites":
        return this.updateSprite(file, version, data, properties);
      case "maps":
        return this.updateMap(file, version, data);
      case "ms":
        return this.updateCode(file, version, data);
    }
  };

  Runtime.prototype.projectFileDeleted = function(type, file) {
    switch (type) {
      case "sprites":
        return delete this.sprites[file.substring(0, file.length - 4).replace(/-/g, "/")];
      case "maps":
        return delete this.maps[file.substring(0, file.length - 5).replace(/-/g, "/")];
    }
  };

  Runtime.prototype.projectOptionsUpdated = function(msg) {
    this.orientation = msg.orientation;
    this.aspect = msg.aspect;
    return this.screen.resize();
  };

  Runtime.prototype.updateSprite = function(name, version, data, properties) {
    var img, slug;
    slug = name;
    name = name.replace(/-/g, "/");
    if (data != null) {
      data = "data:image/png;base64," + data;
      if (this.sprites[name] != null) {
        img = new Image;
        img.crossOrigin = "Anonymous";
        img.src = data;
        return img.onload = (function(_this) {
          return function() {
            UpdateSprite(_this.sprites[name], img, properties);
            return _this.updateMaps();
          };
        })(this);
      } else {
        this.sprites[name] = LoadSprite(data, properties, (function(_this) {
          return function() {
            return _this.updateMaps();
          };
        })(this));
        return this.sprites[name].name = name;
      }
    } else {
      if (this.sprites[name] != null) {
        img = new Image;
        img.crossOrigin = "Anonymous";
        img.src = this.url + "sprites/" + slug + (".png?v=" + version);
        return img.onload = (function(_this) {
          return function() {
            UpdateSprite(_this.sprites[name], img, properties);
            return _this.updateMaps();
          };
        })(this);
      } else {
        this.sprites[name] = LoadSprite(this.url + "sprites/" + slug + (".png?v=" + version), properties, (function(_this) {
          return function() {
            return _this.updateMaps();
          };
        })(this));
        return this.sprites[name].name = name;
      }
    }
  };

  Runtime.prototype.updateMap = function(name, version, data) {
    var m, url;
    name = name.replace(/-/g, "/");
    if (data != null) {
      m = this.maps[name];
      if (m != null) {
        UpdateMap(m, data);
        return m.needs_update = true;
      } else {
        m = new MicroMap(1, 1, 1, 1);
        UpdateMap(m, data);
        this.maps[name] = m;
        return this.maps[name].name = name;
      }
    } else {
      url = this.url + ("maps/" + name + ".json?v=" + version);
      m = this.maps[name];
      if (m != null) {
        return m.loadFile(url);
      } else {
        this.maps[name] = LoadMap(url);
        return this.maps[name].name = name;
      }
    }
  };

  Runtime.prototype.updateCode = function(name, version, data) {
    var req, url;
    if (data != null) {
      this.sources[name] = data;
      if ((this.vm != null) && data !== this.update_memory[name]) {
        this.vm.clearWarnings();
      }
      return this.updateSource(name, data, true);
    } else {
      url = this.url + ("ms/" + name + ".ms?v=" + version);
      req = new XMLHttpRequest();
      req.onreadystatechange = (function(_this) {
        return function(event) {
          if (req.readyState === XMLHttpRequest.DONE) {
            if (req.status === 200) {
              _this.sources[name] = req.responseText;
              return _this.updateSource(name, _this.sources[name], true);
            }
          }
        };
      })(this);
      req.open("GET", url);
      return req.send();
    }
  };

  Runtime.prototype.setTickRate = function(value) {
    var err;
    this.tick_rate_override = value === "60" || value === "120" || value === "240" || value === "auto" ? value : null;
    try {
      return PageStorage.setItem(PageKey("ms_tick_mode"), this.tick_rate_override || "game");
    } catch (error) {
      err = error;
    }
  };

  Runtime.prototype.setFrameRate = function(value) {
    var err;
    this.frame_rate_override = value === "60" || value === "120" || value === "240" || value === "auto" ? value : null;
    try {
      return PageStorage.setItem(PageKey("ms_frame_rate"), this.frame_rate_override || "game");
    } catch (error) {
      err = error;
    }
  };

  Runtime.prototype.stop = function() {
    this.stopped = true;
    if (this.audio.pauseAll != null) {
      return this.audio.pauseAll();
    } else {
      return this.audio.cancelBeeps();
    }
  };

  Runtime.prototype.stepForward = function() {
    if (this.stopped) {
      this.updateCall();
      this.drawCall();
      if (this.vm.runner.tick != null) {
        this.vm.runner.tick();
      }
      return this.watchStep();
    }
  };

  Runtime.prototype.resume = function() {
    if (this.stopped) {
      this.stopped = false;
      if (this.audio.resumeAll != null) {
        this.audio.resumeAll();
      }
      return requestAnimationFrame((function(_this) {
        return function() {
          return _this.timer();
        };
      })(this));
    }
  };

  Runtime.prototype.timer = function() {
    var target, time;
    if (this.stopped) {
      return;
    }
    requestAnimationFrame((function(_this) {
      return function(stamp) {
        return _this.timer(stamp);
      };
    })(this));
    time = typeof performance !== "undefined" && (performance.now != null) ? performance.now() : Date.now();
    if (typeof this.hasPerfMonitor === "function" ? this.hasPerfMonitor() : void 0) {
      if (this.dev == null) {
        this.dev = new DevOverlay(this);
      }
      this.dev.tick(time);
    }
    target = this.unlockTarget();
    if (this.dev != null) {
      this.dev.stats.holdRate = target > 0;
    }
    if (target > 0) {
      this.unlocked = target;
      if (!this.unlock_running) {
        this.unlockedStep();
      }
      return;
    }
    this.unlocked = 0;
    return this.frameStep(time);
  };

  Runtime.prototype.unlockTarget = function() {
    var hz, n, ref;
    if ((this.dev == null) || (this.frame_rate_override == null) || ((ref = document.hidden) != null ? ref : false)) {
      return 0;
    }
    n = (function() {
      switch (this.frame_rate_override) {
        case "60":
          return 60;
        case "120":
          return 120;
        case "240":
          return 240;
        default:
          return 0;
      }
    }).call(this);
    if (n === 0 || !(this.dev.stats.bestHz > 0)) {
      return 0;
    }
    hz = this.dev.stats.screenHz();
    if (hz > 540) {
      return 0;
    }
    if (n > hz * 1.08) {
      return n;
    } else {
      return 0;
    }
  };

  Runtime.prototype.unlockedStep = function() {
    var now, period, wait;
    this.unlock_running = false;
    if (!this.unlocked || this.stopped) {
      return;
    }
    if (this.unlock_channel == null) {
      this.unlock_channel = new MessageChannel();
      this.unlock_channel.port1.onmessage = (function(_this) {
        return function() {
          return _this.unlockedStep();
        };
      })(this);
    }
    now = performance.now();
    period = 1000 / this.unlocked;
    if ((this.unlock_next == null) || now - this.unlock_next > 100) {
      this.unlock_next = now;
    }
    if (now >= this.unlock_next - 0.25) {
      this.unlock_next += period;
      this.frameStep(now);
    }
    wait = this.unlock_next - performance.now();
    this.unlock_running = true;
    if (wait > 2.5) {
      return setTimeout(((function(_this) {
        return function() {
          return _this.unlock_channel.port2.postMessage(0);
        };
      })(this)), Math.floor(wait - 1.5));
    } else {
      return this.unlock_channel.port2.postMessage(0);
    }
  };

  Runtime.prototype.frameStep = function(time) {
    var ds, dt, far, fps, i, j, k, locked, max_fps, n, ref, skip, step, sync_update, t0, t1, under, update_rate, usual;
    if ((this.last_time == null) || Math.abs(time - this.last_time) > 160) {
      this.last_time = time - 16;
    }
    dt = time - this.last_time;
    usual = this.dt;
    far = dt > usual * 1.25 && dt <= usual * 2.5 ? 1 : dt < usual * .75 ? -1 : 0;
    if (far !== 0 && far === this.far_before) {
      this.dt = dt;
    } else {
      this.dt = this.dt * .9 + dt * .1;
    }
    this.far_before = far;
    this.last_time = time;
    this.vm.context.global.system.fps = Math.round(fps = 1000 / this.dt);
    update_rate = this.vm.context.global.system.update_rate;
    if ((update_rate == null) || !(update_rate > 0) || !isFinite(update_rate)) {
      update_rate = 60;
    }
    k = Math.round(fps / update_rate);
    n = Math.round(update_rate / fps);
    locked = k >= 1 && k <= 4 && Math.abs(fps - k * update_rate) < update_rate * k * 0.04;
    under = !locked && n >= 2 && n <= 4 && Math.abs(fps * n - update_rate) < update_rate * 0.04;
    if (locked) {
      this.lock_phase = ((this.lock_phase || 0) + 1) % k;
      ds = this.lock_phase === 0 ? 1 : 0;
      this.floating_frame = this.current_frame + ds + (k > 1 ? this.lock_phase / k - 0.5 : 0.5);
    } else if (under) {
      this.lock_phase = 0;
      ds = n;
      this.floating_frame = this.current_frame + ds + 0.5;
    } else {
      this.lock_phase = 0;
      if (this.was_locked) {
        this.floating_frame = this.current_frame;
      }
      step = far !== 0 ? dt : this.dt;
      this.floating_frame += step * update_rate / 1000;
      ds = Math.min(10, Math.round(this.floating_frame - this.current_frame));
    }
    this.was_locked = locked || under;
    sync_update = this.vm.context.global.system.sync_update;
    t0 = performance.now();
    if (sync_update) {
      this.updateCall();
    } else {
      for (i = j = 1, ref = ds; j <= ref; i = j += 1) {
        this.updateCall();
        if (i < ds) {
          if (this.vm.runner.tick != null) {
            this.vm.runner.tick();
          }
        }
      }
    }
    this.current_frame += ds;
    this.vm.context.global.system.tick_progress = Math.max(0, Math.min(1, this.floating_frame - this.current_frame + .5));
    max_fps = this.vm.context.global.system.max_fps;
    this.vm.context.global.system.frame_rate_override = this.frame_rate_override;
    this.vm.context.global.system.tick_rate_override = this.tick_rate_override;
    switch (this.frame_rate_override) {
      case "60":
        max_fps = 60;
        break;
      case "120":
        max_fps = 120;
        break;
      case "240":
        max_fps = 240;
        break;
      case "auto":
        max_fps = 0;
    }
    skip = false;
    if ((max_fps != null) && max_fps > 0 && !sync_update) {
      if (max_fps === update_rate) {
        skip = ds === 0;
      } else {
        skip = time - this.last_draw < 1000 / max_fps - 2;
      }
    }
    t1 = performance.now();
    if (!skip) {
      this.drawCall();
      this.last_draw = time;
      if (this.dev != null) {
        this.dev.frame(t1 - t0, performance.now() - t1, (sync_update ? 1 : ds));
      }
    }
    if (this.vm.runner.tick != null) {
      this.vm.runner.tick();
    }
    if (ds > 0) {
      return this.watchStep();
    }
  };

  Runtime.prototype.updateCall = function() {
    var err;
    if (this.vm.runner.triggers_controls_update) {
      if (this.vm.runner.updateControls == null) {
        this.vm.runner.updateControls = (function(_this) {
          return function() {
            return _this.updateControls();
          };
        })(this);
      }
    } else {
      this.updateControls();
    }
    try {
      this.vm.call("update");
      this.time_machine.step();
      this.reportWarnings();
      if (this.vm.error_info != null) {
        err = this.vm.error_info;
        err.type = "update";
        return this.listener.reportError(err);
      }
    } catch (error) {
      err = error;
      if (this.report_errors) {
        return this.listener.reportError(err);
      }
    }
  };

  Runtime.prototype.drawCall = function() {
    var err;
    try {
      this.screen.initDraw();
      this.screen.updateInterface();
      this.vm.call("draw");
      this.reportWarnings();
      if (this.vm.error_info != null) {
        err = this.vm.error_info;
        err.type = "draw";
        this.listener.reportError(err);
      }
    } catch (error) {
      err = error;
      if (this.report_errors) {
        this.listener.reportError(err);
      }
    }
    if (this.screen.afterDraw != null) {
      this.screen.afterDraw();
    }
    return this.html_pages.place();
  };

  Runtime.prototype.reportWarnings = function() {
    var key, ref, ref1, ref2, ref3, ref4, value;
    if (this.vm != null) {
      ref = this.vm.context.warnings.invoking_non_function;
      for (key in ref) {
        value = ref[key];
        if (!value.reported) {
          value.reported = true;
          this.listener.reportError({
            error: "",
            type: "non_function",
            expression: value.expression,
            line: value.line,
            column: value.column,
            file: value.file
          });
        }
      }
      ref1 = this.vm.context.warnings.using_undefined_variable;
      for (key in ref1) {
        value = ref1[key];
        if (!value.reported) {
          value.reported = true;
          this.listener.reportError({
            error: "",
            type: "undefined_variable",
            expression: value.expression,
            line: value.line,
            column: value.column,
            file: value.file
          });
        }
      }
      ref2 = this.vm.context.warnings.assigning_field_to_undefined;
      for (key in ref2) {
        value = ref2[key];
        if (!value.reported) {
          value.reported = true;
          this.listener.reportError({
            error: "",
            type: "assigning_undefined",
            expression: value.expression,
            line: value.line,
            column: value.column,
            file: value.file
          });
        }
      }
      ref3 = this.vm.context.warnings.assigning_api_variable;
      for (key in ref3) {
        value = ref3[key];
        if (!value.reported) {
          value.reported = true;
          this.listener.reportError({
            error: "",
            type: "assigning_api_variable",
            expression: value.expression,
            line: value.line,
            column: value.column,
            file: value.file
          });
        }
      }
      ref4 = this.vm.context.warnings.assignment_as_condition;
      for (key in ref4) {
        value = ref4[key];
        if (!value.reported) {
          value.reported = true;
          this.listener.reportError({
            error: "",
            type: "assignment_as_condition",
            line: value.line,
            column: value.column,
            file: value.file
          });
        }
      }
    }
  };

  Runtime.prototype.updateControls = function() {
    var c, err, j, key, l, len1, len2, quick, quickTouch, ref, ref1, ref2, ref3, sys, t, touches;
    ref = this.connections;
    for (j = 0, len1 = ref.length; j < len1; j++) {
      c = ref[j];
      c.update();
    }
    sys = (ref1 = this.vm) != null ? (ref2 = ref1.context) != null ? (ref3 = ref2.global) != null ? ref3.system : void 0 : void 0 : void 0;
    if ((sys != null) && typeof document !== "undefined") {
      if (!this.watching_visibility) {
        this.watching_visibility = true;
        document.addEventListener("visibilitychange", (function(_this) {
          return function() {
            if (document.visibilityState === "hidden") {
              return _this.was_hidden = true;
            }
          };
        })(this));
      }
      sys.visible = document.visibilityState === "hidden" || this.was_hidden ? 0 : 1;
      this.was_hidden = false;
      sys.focused = sys.visible && ((document.hasFocus == null) || document.hasFocus()) ? 1 : 0;
    }
    touches = Object.keys(this.screen.touches);
    this.touch.touching = touches.length > 0 ? 1 : 0;
    this.touch.touches = [];
    for (l = 0, len2 = touches.length; l < len2; l++) {
      key = touches[l];
      t = this.screen.touches[key];
      this.touch.x = t.x;
      this.touch.y = t.y;
      this.touch.touches.push({
        x: t.x,
        y: t.y,
        id: key
      });
    }
    quick = this.screen.pressed_since && !this.mouse.pressed && !this.previous_mouse_pressed;
    this.screen.pressed_since = false;
    if ((this.mouse.pressed && !this.previous_mouse_pressed) || quick) {
      this.previous_mouse_pressed = true;
      this.mouse.press = 1;
    } else {
      this.mouse.press = 0;
    }
    if (!this.mouse.pressed && this.previous_mouse_pressed && !quick) {
      this.previous_mouse_pressed = false;
      this.mouse.release = 1;
    } else {
      this.mouse.release = 0;
    }
    this.mouse.wheel = this.screen.wheel || 0;
    this.screen.wheel = 0;
    quickTouch = this.screen.touched_since && !this.touch.touching && !this.previous_touch;
    this.screen.touched_since = false;
    if ((this.touch.touching && !this.previous_touch) || quickTouch) {
      this.previous_touch = true;
      this.touch.press = 1;
    } else {
      this.touch.press = 0;
    }
    if (!this.touch.touching && this.previous_touch && !quickTouch) {
      this.previous_touch = false;
      this.touch.release = 1;
    } else {
      this.touch.release = 0;
    }
    this.vm.context.global.system.file.dropped = 0;
    if (this.files_dropped != null) {
      this.vm.context.global.system.file.dropped = this.files_dropped;
      delete this.files_dropped;
    }
    this.vm.context.global.system.file.loaded = 0;
    if (this.files_loaded != null) {
      this.vm.context.global.system.file.loaded = this.files_loaded;
      delete this.files_loaded;
    }
    this.gamepad.update();
    this.keyboard.update();
    try {
      this.vm.context.global.system.inputs.gamepad = this.gamepad.count > 0 ? 1 : 0;
    } catch (error) {
      err = error;
    }
  };

  Runtime.prototype.getAssetURL = function(asset) {
    return this.url + "assets/" + asset + ".glb";
  };

  Runtime.prototype.getWatcher = function() {
    return this.watcher || (this.watcher = new Watcher(this));
  };

  Runtime.prototype.watch = function(variables) {
    return this.getWatcher().watch(variables);
  };

  Runtime.prototype.watchStep = function() {
    return this.getWatcher().step();
  };

  Runtime.prototype.stopWatching = function() {
    return this.getWatcher().stop();
  };

  Runtime.prototype.exit = function() {
    var err;
    this.stop();
    if (this.screen.clear != null) {
      setTimeout(((function(_this) {
        return function() {
          return _this.screen.clear();
        };
      })(this)), 1);
    }
    try {
      this.listener.exit();
    } catch (error) {
      err = error;
    }
    try {
      if ((navigator.app != null) && (navigator.app.exitApp != null)) {
        navigator.app.exitApp();
      }
    } catch (error) {
      err = error;
    }
    try {
      return window.close();
    } catch (error) {
      err = error;
    }
  };

  Runtime.prototype.createDropFeature = function() {
    document.addEventListener("dragenter", (function(_this) {
      return function(event) {
        return event.stopPropagation();
      };
    })(this));
    document.addEventListener("dragleave", (function(_this) {
      return function(event) {
        return event.stopPropagation();
      };
    })(this));
    document.addEventListener("dragover", (function(_this) {
      return function(event) {
        event.preventDefault();
        if (player.runtime.screen.mouseMove != null) {
          return player.runtime.screen.mouseMove(event);
        }
      };
    })(this));
    return document.addEventListener("drop", (function(_this) {
      return function(event) {
        var err, file, files, i, index, j, len1, list, processFile, ref, result;
        event.preventDefault();
        event.stopPropagation();
        try {
          list = [];
          files = [];
          ref = event.dataTransfer.items;
          for (j = 0, len1 = ref.length; j < len1; j++) {
            i = ref[j];
            if (i.kind === "file") {
              file = i.getAsFile();
              files.push(file);
            }
          }
          result = [];
          index = 0;
          processFile = function() {
            var f;
            if (index < files.length) {
              f = files[index++];
              return loadFile(f, function(data) {
                result.push({
                  name: f.name,
                  size: f.size,
                  content: data,
                  file_type: f.type
                });
                return processFile();
              });
            } else {
              player.runtime.files_dropped = result;
              if (typeof window.dropHandler === "function") {
                return window.dropHandler(result);
              }
            }
          };
          return processFile();
        } catch (error) {
          err = error;
          return console.error(err);
        }
      };
    })(this));
  };

  return Runtime;

})();

saveFile = function(data, name, type) {
  var a, blob, url;
  a = document.createElement("a");
  document.body.appendChild(a);
  a.style = "display: none";
  blob = new Blob([data], {
    type: type
  });
  url = window.URL.createObjectURL(blob);
  a.href = url;
  a.download = name;
  a.click();
  return window.URL.revokeObjectURL(url);
};

loadWaveFileLib = function(callback) {
  var s;
  if (typeof wavefile !== "undefined" && wavefile !== null) {
    return callback();
  } else {
    s = document.createElement("script");
    s.src = location.origin + "/lib/wavefile/wavefile.js";
    document.head.appendChild(s);
    return s.onload = function() {
      return callback();
    };
  }
};

loadLameJSLib = function(callback) {
  var s;
  if (typeof lamejs !== "undefined" && lamejs !== null) {
    return callback();
  } else {
    s = document.createElement("script");
    s.src = location.origin + "/lib/lamejs/lame.min.js";
    document.head.appendChild(s);
    return s.onload = function() {
      return callback();
    };
  }
};

writeProjectFile = function(name, data, thumb) {
  return window.player.postMessage({
    name: "write_project_file",
    filename: name,
    content: data,
    thumbnail: thumb
  });
};

arrayBufferToBase64 = function(buffer) {
  var binary, bytes, i, j, len, ref;
  binary = '';
  bytes = new Uint8Array(buffer);
  len = bytes.byteLength;
  for (i = j = 0, ref = len - 1; j <= ref; i = j += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary);
};

loadFile = function(file, callback) {
  var fr;
  switch (file.type) {
    case "image/png":
    case "image/jpeg":
      fr = new FileReader;
      fr.onload = function() {
        var img;
        img = new Image;
        img.onload = function() {
          var image;
          image = new msImage(img);
          return callback(image);
        };
        return img.src = fr.result;
      };
      return fr.readAsDataURL(file);
    case "audio/wav":
    case "audio/x-wav":
    case "audio/mp3":
      fr = new FileReader;
      fr.onload = function() {
        return player.runtime.audio.getContext().decodeAudioData(fr.result, function(buffer) {
          return callback(new Sound(player.runtime.audio, buffer));
        });
      };
      return fr.readAsArrayBuffer(file);
    case "application/json":
      fr = new FileReader;
      fr.onload = function() {
        var err, object;
        object = fr.result;
        try {
          object = JSON.parse(fr.result);
        } catch (error) {
          err = error;
        }
        return callback(object);
      };
      return fr.readAsText(file);
    default:
      fr = new FileReader;
      fr.onload = function() {
        return callback(fr.result);
      };
      return fr.readAsText(file);
  }
};

this.System = {
  javascript: function(s) {
    var err, f, res;
    try {
      f = eval("res = function(global) { " + s + " }");
      res = f.call(player.runtime.vm.context.global, player.runtime.vm.context.global);
    } catch (error) {
      err = error;
      console.error(err);
    }
    if (res != null) {
      return res;
    } else {
      return 0;
    }
  },
  file: {
    save: function(obj, name, format, options) {
      var a, c;
      if (obj instanceof MicroSound) {
        return loadWaveFileLib(function() {
          var buffer, ch, ch1, ch2, i, j, l, ref, ref1, wav;
          wav = new wavefile.WaveFile;
          ch1 = [];
          for (i = j = 0, ref = obj.length - 1; j <= ref; i = j += 1) {
            ch1[i] = Math.round(Math.min(1, Math.max(-1, obj.read(0, i))) * 32767);
          }
          if (obj.channels === 2) {
            ch2 = [];
            for (i = l = 0, ref1 = obj.length - 1; l <= ref1; i = l += 1) {
              ch2[i] = Math.round(Math.min(1, Math.max(-1, obj.read(1, i))) * 32767);
            }
            ch = [ch1, ch2];
          } else {
            ch = [ch1];
          }
          wav.fromScratch(ch.length, obj.sampleRate, '16', ch);
          buffer = wav.toBuffer();
          if (typeof name !== "string") {
            name = "sound.wav";
          } else if (!name.endsWith(".wav")) {
            name += ".wav";
          }
          return saveFile(buffer, name, "octet/stream");
        });
      } else if (obj instanceof msImage) {
        c = obj.canvas;
        if (typeof name !== "string") {
          name = "image";
        }
        format = typeof format === "string" && format.toLowerCase() === "jpg" ? "jpg" : "png";
        if (!name.endsWith("." + format)) {
          name += "." + format;
        }
        a = document.createElement("a");
        document.body.appendChild(a);
        a.style = "display: none";
        return c.toBlob(((function(_this) {
          return function(blob) {
            var url;
            url = window.URL.createObjectURL(blob);
            a.href = url;
            a.download = name;
            a.click();
            return window.URL.revokeObjectURL(url);
          };
        })(this)), (format === "png" ? "image/png" : "image/jpeg"), options);
      } else if (typeof obj === "object") {
        obj = System.runtime.vm.storableObject(obj);
        obj = JSON.stringify(obj, null, 2);
        if (typeof name !== "string") {
          name = "data";
        }
        if (!name.endsWith(".json")) {
          name += ".json";
        }
        return saveFile(obj, name, "text/json");
      } else if (typeof obj === "string") {
        if (typeof name !== "string") {
          name = "text";
        }
        if (!name.endsWith(".txt")) {
          name += ".txt";
        }
        return saveFile(obj, name, "text/plain");
      }
    },
    load: function(options, callback) {
      var extensions, i, input, j, ref;
      if (typeof options === "string" || Array.isArray(options)) {
        extensions = options;
      } else {
        extensions = options.extensions || null;
      }
      input = document.createElement("input");
      if (options.multiple) {
        input.multiple = true;
      }
      input.type = "file";
      if (typeof extensions === "string") {
        input.accept = "." + extensions;
      } else if (Array.isArray(extensions)) {
        for (i = j = 0, ref = extensions.length - 1; 0 <= ref ? j <= ref : j >= ref; i = 0 <= ref ? ++j : --j) {
          extensions[i] = "." + extensions[i];
        }
        input.accept = extensions.join(",");
      }
      input.addEventListener("change", (function(_this) {
        return function(event) {
          var files, index, processFile, result;
          files = event.target.files;
          result = [];
          index = 0;
          processFile = function() {
            var f;
            if (index < files.length) {
              f = files[index++];
              return loadFile(f, function(data) {
                result.push({
                  name: f.name,
                  size: f.size,
                  content: data,
                  file_type: f.type
                });
                return processFile();
              });
            } else {
              player.runtime.files_loaded = result;
              if (typeof callback === "function") {
                return callback(result);
              }
            }
          };
          return processFile();
        };
      })(this));
      return input.click();
    },
    setDropHandler: function(handler) {
      return window.dropHandler = handler;
    }
  }
};
