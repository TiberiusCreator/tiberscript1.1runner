var slice = [].slice;

this.Platform = (function() {
  function Platform(runtime) {
    var err, info;
    this.runtime = runtime;
    this.defined = {};
    this.order = [];
    this.state = null;
    this.backend = null;
    this.board_cache = {};
    this.toasts = [];
    this.show_toasts = 1;
    this.events = [];
    if (window.microstudioPlatform != null) {
      try {
        info = window.microstudioPlatform.info();
      } catch (error) {
        err = error;
        info = null;
      }
      if ((info != null) && info.name) {
        this.backend = new PlatformBridgeBackend(this, window.microstudioPlatform, info);
      }
    }
  }

  Platform.prototype.storage = function() {
    var err, s;
    try {
      s = this.runtime.vm.context.global.storage;
    } catch (error) {
      err = error;
      s = null;
    }
    return s;
  };

  Platform.prototype.load = function() {
    var base, j, k, len, part, ref, ref1, s, v;
    if (this.state != null) {
      return this.state;
    }
    s = this.storage();
    if (s == null) {
      return (this.early != null ? this.early : this.early = this.fill({}));
    }
    v = s.get("ms_platform");
    this.state = this.fill((v != null) && typeof v === "object" ? v : {});
    if (this.early != null) {
      ref = ["achievements", "stats", "cloud"];
      for (j = 0, len = ref.length; j < len; j++) {
        part = ref[j];
        ref1 = this.early[part];
        for (k in ref1) {
          v = ref1[k];
          if ((base = this.state[part])[k] == null) {
            base[k] = v;
          }
        }
      }
      this.early = null;
    }
    return this.state;
  };

  Platform.prototype.fill = function(st) {
    if (st.achievements == null) {
      st.achievements = {};
    }
    if (st.stats == null) {
      st.stats = {};
    }
    if (st.boards == null) {
      st.boards = {};
    }
    if (st.cloud == null) {
      st.cloud = {};
    }
    if (st.user == null) {
      st.user = {
        id: "local",
        name: "Player"
      };
    }
    return st;
  };

  Platform.prototype.save = function() {
    var s;
    s = this.storage();
    if ((s != null) && (this.state != null)) {
      return s.set("ms_platform", this.state);
    }
  };

  Platform.prototype.name = function() {
    if (this.backend != null) {
      return this.backend.name;
    } else {
      return "web";
    }
  };

  Platform.prototype.note = function(type, id, extra) {
    this.events.push({
      type: type,
      id: id,
      extra: extra,
      time: Date.now()
    });
    if (this.events.length > 20) {
      return this.events.splice(0, this.events.length - 20);
    }
  };

  Platform.prototype.define = function(id, name, description, icon) {
    id = String(id);
    if (this.defined[id] == null) {
      this.order.push(id);
    }
    this.defined[id] = {
      id: id,
      name: (name != null ? String(name) : id),
      description: (description != null ? String(description) : ""),
      icon: icon || null
    };
    return 1;
  };

  Platform.prototype.unlock = function(id) {
    var st;
    id = String(id);
    st = this.load();
    if (st.achievements[id]) {
      return 0;
    }
    st.achievements[id] = Date.now();
    this.save();
    this.note("achievement", id);
    if (this.backend != null) {
      this.backend.unlock(id);
    }
    if (this.show_toasts && ((this.backend == null) || !this.backend.ownToasts)) {
      this.toast(id);
    }
    return 1;
  };

  Platform.prototype.unlocked = function(id) {
    if (this.load().achievements[String(id)]) {
      return 1;
    } else {
      return 0;
    }
  };

  Platform.prototype.clearAchievement = function(id) {
    var st;
    id = String(id);
    st = this.load();
    delete st.achievements[id];
    this.save();
    if (this.backend != null) {
      this.backend.clearAchievement(id);
    }
    return 1;
  };

  Platform.prototype.achievementList = function() {
    var d, id, ids, j, len, results, st;
    st = this.load();
    ids = this.order.slice();
    for (id in st.achievements) {
      if (ids.indexOf(id) < 0) {
        ids.push(id);
      }
    }
    results = [];
    for (j = 0, len = ids.length; j < len; j++) {
      id = ids[j];
      d = this.defined[id] || {
        id: id,
        name: id,
        description: ""
      };
      results.push({
        id: id,
        name: d.name,
        description: d.description,
        unlocked: (st.achievements[id] ? 1 : 0)
      });
    }
    return results;
  };

  Platform.prototype.stat = function(name) {
    var v;
    v = this.load().stats[String(name)];
    if (typeof v === "number") {
      return v;
    } else {
      return 0;
    }
  };

  Platform.prototype.setStat = function(name, value) {
    value = Number(value);
    if (!isFinite(value)) {
      return 0;
    }
    this.load().stats[String(name)] = value;
    this.save();
    if (this.backend != null) {
      this.backend.setStat(String(name), value);
    }
    return value;
  };

  Platform.prototype.addStat = function(name, amount) {
    if (amount == null) {
      amount = 1;
    }
    return this.setStat(name, this.stat(name) + Number(amount || 0));
  };

  Platform.prototype.submitScore = function(board, score) {
    var base, list, st;
    board = String(board);
    score = Number(score);
    if (!isFinite(score)) {
      return 0;
    }
    st = this.load();
    list = (base = st.boards)[board] != null ? base[board] : base[board] = [];
    list.push({
      name: st.user.name,
      score: score,
      time: Date.now()
    });
    list.sort(function(a, b) {
      return b.score - a.score;
    });
    list.splice(10);
    this.save();
    this.note("score", board, score);
    if (this.backend != null) {
      this.backend.submitScore(board, score);
    }
    return 1;
  };

  Platform.prototype.scores = function(board) {
    var cached, e, i, j, len, list, results;
    board = String(board);
    cached = this.board_cache[board];
    if ((this.backend != null) && ((cached == null) || Date.now() - cached.time > 30000)) {
      this.refreshScores(board);
    }
    list = cached != null ? cached.list : this.load().boards[board] || [];
    results = [];
    for (i = j = 0, len = list.length; j < len; i = ++j) {
      e = list[i];
      results.push({
        rank: e.rank || i + 1,
        name: e.name,
        score: e.score
      });
    }
    return results;
  };

  Platform.prototype.refreshScores = function(board) {
    var base;
    if (this.backend == null) {
      return 0;
    }
    board = String(board);
    if ((base = this.board_cache)[board] == null) {
      base[board] = {
        time: 0,
        list: this.load().boards[board] || []
      };
    }
    this.board_cache[board].time = Date.now();
    this.backend.scores(board, (function(_this) {
      return function(list) {
        if (Array.isArray(list)) {
          return _this.board_cache[board] = {
            time: Date.now(),
            list: list
          };
        }
      };
    })(this));
    return 1;
  };

  Platform.prototype.cloudSave = function(name, value) {
    name = String(name);
    this.load().cloud[name] = JSON.parse(JSON.stringify(value != null ? value : 0));
    this.save();
    if (this.backend != null) {
      this.backend.cloudSave(name, this.state.cloud[name]);
    }
    return 1;
  };

  Platform.prototype.cloudLoad = function(name) {
    var v;
    name = String(name);
    if (this.backend != null) {
      v = this.backend.cloudLoad(name);
      if (v != null) {
        return v;
      }
    }
    v = this.load().cloud[name];
    if (v != null) {
      return v;
    } else {
      return 0;
    }
  };

  Platform.prototype.cloudDelete = function(name) {
    name = String(name);
    delete this.load().cloud[name];
    this.save();
    if (this.backend != null) {
      this.backend.cloudDelete(name);
    }
    return 1;
  };

  Platform.prototype.user = function() {
    var u;
    u = (this.backend != null) && (this.backend.user != null) ? this.backend.user() : null;
    if (u == null) {
      u = this.load().user;
    }
    return {
      id: String(u.id),
      name: String(u.name)
    };
  };

  Platform.prototype.setPlayerName = function(name) {
    this.load().user.name = String(name);
    this.save();
    return 1;
  };

  Platform.prototype.setPresence = function(text) {
    this.presence = String(text != null ? text : "");
    if (this.backend != null) {
      this.backend.setPresence(this.presence);
    }
    return 1;
  };

  Platform.prototype.openOverlay = function(what) {
    if ((this.backend == null) || (this.backend.openOverlay == null)) {
      return 0;
    }
    if (this.backend.openOverlay(String(what || ""))) {
      return 1;
    } else {
      return 0;
    }
  };

  Platform.prototype.use = function(backend) {
    if ((backend == null) || typeof backend !== "object") {
      return 0;
    }
    this.backend = new PlatformCustomBackend(this, backend);
    return 1;
  };

  Platform.prototype.toast = function(id) {
    var d;
    d = this.defined[id] || {
      name: id,
      description: ""
    };
    if ((typeof document === "undefined" || document === null) || (document.body == null)) {
      return;
    }
    if (this.toast_queue == null) {
      this.toast_queue = [];
    }
    this.toast_queue.push(d);
    if (!this.toast_showing) {
      return this.nextToast();
    }
  };

  Platform.prototype.nextToast = function() {
    var box, d, stay, text, title, waiting;
    d = this.toast_queue != null ? this.toast_queue.shift() : null;
    if (d == null) {
      this.toast_showing = false;
      return;
    }
    this.toast_showing = true;
    box = document.createElement("div");
    box.style.cssText = "position:fixed;left:50%;top:14px;transform:translate(-50%,-30px);opacity:0;z-index:1000;background:rgba(14,14,30,0.92);color:#fff;border:1px solid #FFD750;border-radius:8px;padding:8px 14px;font:13px sans-serif;box-shadow:0 4px 18px rgba(0,0,0,0.5);transition:transform .25s,opacity .25s;pointer-events:none;text-align:center;max-width:80vw";
    title = document.createElement("div");
    title.style.cssText = "color:#FFD750;font-weight:bold;font-size:11px;letter-spacing:1px;margin-bottom:2px";
    waiting = this.toast_queue.length;
    title.innerText = "ACHIEVEMENT UNLOCKED" + (waiting > 0 ? "  (+" + waiting + ")" : "");
    text = document.createElement("div");
    text.innerText = d.name + (d.description ? ": " + d.description : "");
    box.appendChild(title);
    box.appendChild(text);
    document.body.appendChild(box);
    requestAnimationFrame((function(_this) {
      return function() {
        box.style.transform = "translate(-50%,0)";
        return box.style.opacity = "1";
      };
    })(this));
    stay = waiting > 2 ? 1400 : waiting > 0 ? 2000 : 3200;
    return setTimeout(((function(_this) {
      return function() {
        box.style.opacity = "0";
        box.style.transform = "translate(-50%,-30px)";
        return setTimeout((function() {
          box.remove();
          return _this.nextToast();
        }), 300);
      };
    })(this)), stay);
  };

  Platform.prototype.getInterface = function() {
    var p;
    if (this["interface"] != null) {
      return this["interface"];
    }
    p = this;
    this["interface"] = {
      define: function(id, name, description, icon) {
        return p.define(id, name, description, icon);
      },
      unlock: function(id) {
        return p.unlock(id);
      },
      unlocked: function(id) {
        return p.unlocked(id);
      },
      clearAchievement: function(id) {
        return p.clearAchievement(id);
      },
      achievementList: function() {
        return p.achievementList();
      },
      stat: function(name) {
        return p.stat(name);
      },
      setStat: function(name, value) {
        return p.setStat(name, value);
      },
      addStat: function(name, amount) {
        return p.addStat(name, amount);
      },
      submitScore: function(board, score) {
        return p.submitScore(board, score);
      },
      scores: function(board) {
        return p.scores(board);
      },
      refreshScores: function(board) {
        return p.refreshScores(board);
      },
      cloudSave: function(name, value) {
        return p.cloudSave(name, value);
      },
      cloudLoad: function(name) {
        return p.cloudLoad(name);
      },
      cloudDelete: function(name) {
        return p.cloudDelete(name);
      },
      user: function() {
        return p.user();
      },
      setPlayerName: function(name) {
        return p.setPlayerName(name);
      },
      setPresence: function(text) {
        return p.setPresence(text);
      },
      openOverlay: function(what) {
        return p.openOverlay(what);
      },
      showToasts: function(value) {
        return p.show_toasts = (value ? 1 : 0);
      },
      use: function(backend) {
        return p.use(backend);
      },
      events: function() {
        return p.events.slice();
      }
    };
    Object.defineProperty(this["interface"], "name", {
      get: (function() {
        return p.name();
      }),
      enumerable: true
    });
    Object.defineProperty(this["interface"], "ready", {
      get: (function() {
        if ((p.backend == null) || p.backend.ready) {
          return 1;
        } else {
          return 0;
        }
      }),
      enumerable: true
    });
    Object.defineProperty(this["interface"], "__engine", {
      value: true,
      enumerable: false
    });
    return this["interface"];
  };

  return Platform;

})();

this.PlatformBridgeBackend = (function() {
  function PlatformBridgeBackend(platform, bridge, info) {
    var base, err, id, ref, st, value;
    this.platform = platform;
    this.bridge = bridge;
    this.name = info.name;
    this.ownToasts = !!info.ownToasts;
    if (info.user != null) {
      this.cached_user = info.user;
    }
    this.ready = true;
    try {
      st = this.platform.load();
      if (info.achievements != null) {
        ref = info.achievements;
        for (id in ref) {
          value = ref[id];
          if (value) {
            if ((base = st.achievements)[id] == null) {
              base[id] = Date.now();
            }
          }
        }
      }
      this.platform.save();
    } catch (error) {
      err = error;
      console.info("platform bridge: " + err);
    }
  }

  PlatformBridgeBackend.prototype.call = function() {
    var args, err, method;
    method = arguments[0], args = 2 <= arguments.length ? slice.call(arguments, 1) : [];
    try {
      return this.bridge.call(method, args);
    } catch (error) {
      err = error;
      return console.info("platform " + method + ": " + err);
    }
  };

  PlatformBridgeBackend.prototype.unlock = function(id) {
    return this.call("unlock", id);
  };

  PlatformBridgeBackend.prototype.clearAchievement = function(id) {
    return this.call("clearAchievement", id);
  };

  PlatformBridgeBackend.prototype.setStat = function(name, value) {
    return this.call("setStat", name, value);
  };

  PlatformBridgeBackend.prototype.submitScore = function(board, score) {
    return this.call("submitScore", board, score);
  };

  PlatformBridgeBackend.prototype.scores = function(board, done) {
    var err, p;
    try {
      p = this.bridge.request("scores", [board]);
      if ((p != null) && (p.then != null)) {
        return p.then(done)["catch"](function() {
          return done(null);
        });
      }
    } catch (error) {
      err = error;
      return done(null);
    }
  };

  PlatformBridgeBackend.prototype.cloudSave = function(name, value) {
    return this.call("cloudSave", name, JSON.stringify(value));
  };

  PlatformBridgeBackend.prototype.cloudLoad = function(name) {
    var err, v;
    try {
      v = this.bridge.read("cloudLoad", [name]);
      if ((v != null) && v !== "") {
        return JSON.parse(v);
      } else {
        return null;
      }
    } catch (error) {
      err = error;
      return null;
    }
  };

  PlatformBridgeBackend.prototype.cloudDelete = function(name) {
    return this.call("cloudDelete", name);
  };

  PlatformBridgeBackend.prototype.user = function() {
    return this.cached_user || null;
  };

  PlatformBridgeBackend.prototype.setPresence = function(text) {
    return this.call("setPresence", text);
  };

  PlatformBridgeBackend.prototype.openOverlay = function(what) {
    var err;
    try {
      return this.bridge.read("openOverlay", [what]);
    } catch (error) {
      err = error;
      return false;
    }
  };

  return PlatformBridgeBackend;

})();

this.PlatformCustomBackend = (function() {
  function PlatformCustomBackend(platform, impl) {
    this.platform = platform;
    this.impl = impl;
    this.name = String(this.impl.name || "custom");
    this.ready = true;
    this.ownToasts = !!this.impl.ownToasts;
  }

  PlatformCustomBackend.prototype["try"] = function() {
    var args, err, f, method;
    method = arguments[0], args = 2 <= arguments.length ? slice.call(arguments, 1) : [];
    f = this.impl[method];
    if (typeof f !== "function") {
      return null;
    }
    try {
      return f.apply(this.impl, args);
    } catch (error) {
      err = error;
      console.info("platform " + method + ": " + err);
      return null;
    }
  };

  PlatformCustomBackend.prototype.unlock = function(id) {
    return this["try"]("unlock", id);
  };

  PlatformCustomBackend.prototype.clearAchievement = function(id) {
    return this["try"]("clearAchievement", id);
  };

  PlatformCustomBackend.prototype.setStat = function(name, value) {
    return this["try"]("setStat", name, value);
  };

  PlatformCustomBackend.prototype.submitScore = function(board, score) {
    return this["try"]("submitScore", board, score);
  };

  PlatformCustomBackend.prototype.scores = function(board, done) {
    if (typeof this.impl.scores !== "function") {
      return done(null);
    } else {
      return this["try"]("scores", board, done);
    }
  };

  PlatformCustomBackend.prototype.cloudSave = function(name, value) {
    return this["try"]("cloudSave", name, value);
  };

  PlatformCustomBackend.prototype.cloudLoad = function(name) {
    return this["try"]("cloudLoad", name);
  };

  PlatformCustomBackend.prototype.cloudDelete = function(name) {
    return this["try"]("cloudDelete", name);
  };

  PlatformCustomBackend.prototype.user = function() {
    return this["try"]("user");
  };

  PlatformCustomBackend.prototype.setPresence = function(text) {
    return this["try"]("setPresence", text);
  };

  PlatformCustomBackend.prototype.openOverlay = function(what) {
    return this["try"]("openOverlay", what);
  };

  return PlatformCustomBackend;

})();
