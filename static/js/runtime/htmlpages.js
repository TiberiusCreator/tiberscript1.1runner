this.HtmlPages = (function() {
  function HtmlPages(runtime) {
    this.runtime = runtime;
    this.pages = {};
    this.sources = {};
    this.count = 0;
    this["interface"] = {
      show: (function(_this) {
        return function(name) {
          return _this.show(name, true);
        };
      })(this),
      hud: (function(_this) {
        return function(name) {
          return _this.show(name, false);
        };
      })(this),
      hide: (function(_this) {
        return function(name) {
          return _this.hide(name);
        };
      })(this),
      send: (function(_this) {
        return function(name, text) {
          return _this.post(name, {
            text: String(text)
          });
        };
      })(this),
      receive: (function(_this) {
        return function(name) {
          return _this.receive(name);
        };
      })(this),
      set: (function(_this) {
        return function(name, id, text) {
          return _this.post(name, {
            set: String(id),
            text: String(text)
          });
        };
      })(this),
      page: (function(_this) {
        return function(name, text) {
          return _this.define(name, text);
        };
      })(this),
      __update: (function(_this) {
        return function(name, data) {
          return _this.post(name, {
            tb: data
          });
        };
      })(this),
      __take: (function(_this) {
        return function(name) {
          var page;
          page = _this.pages[_this.key(name)];
          if ((page != null) && page.tb.length > 0) {
            return page.tb.splice(0);
          } else {
            return null;
          }
        };
      })(this)
    };
    window.addEventListener("message", (function(_this) {
      return function(event) {
        return _this.message(event);
      };
    })(this));
  }

  HtmlPages.prototype.getInterface = function() {
    return this["interface"];
  };

  HtmlPages.prototype.show = function(name, input) {
    var page;
    page = this.page(name);
    if (page == null) {
      return;
    }
    page.input = input;
    page.frame.style.display = "block";
    page.frame.style.pointerEvents = input ? "auto" : "none";
    page.frame.tabIndex = input ? 0 : -1;
    this.place(true);
    if (input) {
      page.frame.focus();
    }
  };

  HtmlPages.prototype.hide = function(name) {
    var had_focus, page;
    page = this.pages[this.key(name)];
    if ((page == null) || page.frame.style.display === "none") {
      return;
    }
    had_focus = document.activeElement === page.frame;
    page.frame.style.display = "none";
    if (had_focus) {
      page.frame.blur();
      window.focus();
    }
  };

  HtmlPages.prototype.receive = function(name) {
    var page;
    page = this.pages[this.key(name)];
    if ((page != null) && page.inbox.length > 0) {
      return page.inbox.shift();
    } else {
      return null;
    }
  };

  HtmlPages.prototype.post = function(name, data) {
    var page;
    page = this.page(name);
    if (page == null) {
      return;
    }
    if (page.ready) {
      page.frame.contentWindow.postMessage({
        __ms_page_in: 1,
        set: data.set,
        text: data.text,
        tb: data.tb
      }, "*");
    } else {
      page.outbox.push(data);
    }
  };

  HtmlPages.prototype.key = function(name) {
    return String(name).replace(/\//g, "-");
  };

  HtmlPages.prototype.define = function(name, text) {
    var key, page;
    key = this.key(name);
    this.sources[key] = text != null ? String(text) : "";
    page = this.pages[key];
    if (page != null) {
      page.ready = false;
      this.fill(page, this.sources[key]);
    }
  };

  HtmlPages.prototype.fill = function(page, text) {
    var doctype, ref;
    doctype = ((ref = text.match(/^\s*<!doctype[^>]*>/i)) != null ? ref[0] : void 0) || "";
    return page.frame.srcdoc = (doctype || "<!DOCTYPE html>") + this.bridge(page.name) + text.slice(doctype.length);
  };

  HtmlPages.prototype.page = function(name) {
    var a, asset, frame, key, n, page, ref, ref1, source, url;
    key = this.key(name);
    if (this.pages[key] != null) {
      return this.pages[key];
    }
    source = this.sources[key];
    asset = null;
    if (source == null) {
      ref = this.runtime.assets;
      for (n in ref) {
        a = ref[n];
        if (a.file === (key + ".html")) {
          asset = a;
        }
      }
      if (asset == null) {
        if (!((ref1 = this.missing) != null ? ref1[key] : void 0)) {
          this.runtime.listener.log("html: there is no page assets/" + key + ".html");
        }
        (this.missing != null ? this.missing : this.missing = {})[key] = true;
        return null;
      }
    }
    frame = document.createElement("iframe");
    frame.setAttribute("sandbox", "allow-scripts allow-same-origin allow-forms allow-modals allow-popups allow-pointer-lock allow-downloads");
    frame.setAttribute("allow", "fullscreen; autoplay; gamepad; clipboard-read; clipboard-write; xr-spatial-tracking; accelerometer; gyroscope");
    frame.setAttribute("allowtransparency", "true");
    frame.style.cssText = "position:fixed;border:none;background:transparent;display:none;z-index:2;color-scheme:normal;";
    page = this.pages[key] = {
      name: key,
      frame: frame,
      ready: false,
      outbox: [],
      inbox: [],
      tb: [],
      input: true
    };
    this.count += 1;
    frame.addEventListener("load", (function(_this) {
      return function() {
        var data, i, len, ref2;
        if (!frame.srcdoc) {
          return;
        }
        page.ready = true;
        ref2 = page.outbox.splice(0);
        for (i = 0, len = ref2.length; i < len; i++) {
          data = ref2[i];
          frame.contentWindow.postMessage({
            __ms_page_in: 1,
            set: data.set,
            text: data.text,
            tb: data.tb
          }, "*");
        }
      };
    })(this));
    (document.getElementById("canvaswrapper") || document.body).appendChild(frame);
    if (source != null) {
      this.fill(page, source);
      return page;
    }
    url = this.runtime.url + "assets/" + asset.file;
    if (asset.version != null) {
      url += "?v=" + asset.version;
    }
    fetch(url).then(function(r) {
      return r.text();
    }).then((function(_this) {
      return function(text) {
        if (_this.sources[key] == null) {
          return _this.fill(page, text);
        }
      };
    })(this))["catch"]((function(_this) {
      return function(err) {
        return _this.runtime.listener.log("html: assets/" + key + ".html could not be read");
      };
    })(this));
    return page;
  };

  HtmlPages.prototype.bridge = function(key) {
    var base;
    base = new URL(this.runtime.url || "", location.href).href;
    return "<base href=\"" + (base.replace(/"/g, "&quot;")) + "\"><style>html,body{background:transparent}</style><script>\n(function(){\n  var name = " + (JSON.stringify(key)) + ", handlers = [], waiting = [];\n  function post(m){ try { parent.postMessage(m, \"*\"); } catch (e) {} }\n  window.game = {\n    send: function (text) { post({ __ms_page: name, text: String(text) }); },\n    __tb: function (m) { post({ __ms_page: name, tb: m }); },\n    on: function (fn) { handlers.push(fn); waiting.splice(0).forEach(function (t) { fn(t); }); }\n  };\n  window.addEventListener(\"message\", function (e) {\n    var d = e.data;\n    if (e.source !== parent || !d || d.__ms_page_in !== 1) return;\n    if (d.tb !== undefined) { if (window.__tb) window.__tb(d.tb); else (window.__tbq || (window.__tbq = [])).push(d.tb); return; }\n    if (d.set !== undefined) { var el = document.getElementById(d.set); if (el) el.textContent = d.text; return; }\n    if (handlers.length) handlers.forEach(function (h) { h(d.text); }); else waiting.push(d.text);\n  });\n  document.addEventListener(\"click\", function (e) {\n    var t = e.target && e.target.closest ? e.target.closest(\"[data-send]\") : null;\n    if (t) window.game.send(t.getAttribute(\"data-send\"));\n  });\n  function say(text){ post({ __ms_page: name, log: String(text) }); }\n  [\"log\", \"info\", \"warn\", \"error\"].forEach(function (kind) {\n    var real = console[kind] ? console[kind].bind(console) : function () {};\n    console[kind] = function () {\n      var parts = [];\n      for (var i = 0; i < arguments.length; i++) { var a = arguments[i]; try { parts.push(typeof a === \"string\" ? a : JSON.stringify(a)); } catch (x) { parts.push(String(a)); } }\n      say(parts.join(\" \"));\n      real.apply(console, arguments);\n    };\n  });\n  window.addEventListener(\"error\", function (e) { say(\"error: \" + (e && e.message ? e.message : \"an error\") + (e && e.lineno ? \" (line \" + e.lineno + \")\" : \"\")); });\n  window.addEventListener(\"unhandledrejection\", function (e) { var r = e && e.reason; say(\"error: \" + ((r && r.message) || r)); });\n})();\n</script>";
  };

  HtmlPages.prototype.message = function(event) {
    var data, page;
    data = event.data;
    if ((data == null) || typeof data !== "object" || typeof data.__ms_page !== "string") {
      return;
    }
    page = this.pages[data.__ms_page];
    if ((page == null) || event.source !== page.frame.contentWindow) {
      return;
    }
    if (data.log != null) {
      this.runtime.listener.log("html " + page.name + ": " + data.log);
    } else if (data.tb != null) {
      page.tb.push(data.tb);
      if (page.tb.length > 1000) {
        page.tb.shift();
      }
    } else {
      page.inbox.push(String(data.text));
      if (page.inbox.length > 1000) {
        page.inbox.shift();
      }
    }
  };

  HtmlPages.prototype.place = function(force) {
    var canvas, key, page, r, ref, ref1, s;
    if (force == null) {
      force = false;
    }
    if (this.count === 0) {
      return;
    }
    canvas = (ref = this.runtime.screen) != null ? ref.canvas : void 0;
    if (canvas == null) {
      return;
    }
    r = canvas.getBoundingClientRect();
    if (!force && (this.rect != null) && r.left === this.rect.left && r.top === this.rect.top && r.width === this.rect.width && r.height === this.rect.height) {
      return;
    }
    this.rect = r;
    ref1 = this.pages;
    for (key in ref1) {
      page = ref1[key];
      s = page.frame.style;
      s.left = r.left + "px";
      s.top = r.top + "px";
      s.width = r.width + "px";
      s.height = r.height + "px";
    }
  };

  return HtmlPages;

})();
