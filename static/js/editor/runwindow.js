this.RunWindow = (function() {
  function RunWindow(app) {
    this.app = app;
    this.app.appui.setAction("run-button", (function(_this) {
      return function() {
        return _this.play();
      };
    })(this));
    this.app.appui.setAction("pause-button", (function(_this) {
      return function() {
        return _this.pause();
      };
    })(this));
    this.app.appui.setAction("reload-button", (function(_this) {
      return function() {
        return _this.reload();
      };
    })(this));
    this.app.appui.setAction("run-button-win", (function(_this) {
      return function() {
        return _this.play();
      };
    })(this));
    this.app.appui.setAction("pause-button-win", (function(_this) {
      return function() {
        return _this.pause();
      };
    })(this));
    this.app.appui.setAction("reload-button-win", (function(_this) {
      return function() {
        return _this.reload();
      };
    })(this));
    this.app.appui.setAction("detach-button", (function(_this) {
      return function() {
        return _this.detach();
      };
    })(this));
    this.app.appui.setAction("qrcode-button", (function(_this) {
      return function() {
        return _this.showQRCode();
      };
    })(this));
    this.app.appui.setAction("take-picture-button", (function(_this) {
      return function() {
        return _this.takePicture();
      };
    })(this));
    this.app.appui.setAction("record-button", (function(_this) {
      return function() {
        return _this.recordButton();
      };
    })(this));
    this.app.appui.setAction("dev-overlay-button", (function(_this) {
      return function() {
        return _this.postMessage({
          name: "toggle_dev_overlay"
        });
      };
    })(this));
    this.app.appui.setAction("code-tunables", (function(_this) {
      return function() {
        return _this.toggleTunables();
      };
    })(this));
    this.app.appui.setAction("step-forward-button", (function(_this) {
      return function() {
        return _this.stepForward();
      };
    })(this));
    this.app.appui.setAction("step-forward-button-win", (function(_this) {
      return function() {
        return _this.stepForward();
      };
    })(this));
    if (window.ms_standalone) {
      document.getElementById("qrcode-button").style.display = "none";
    }
    this.app.appui.setAction("clear-button", (function(_this) {
      return function() {
        return _this.clear();
      };
    })(this));
    this.app.appui.setAction("console-options-button", (function(_this) {
      return function() {
        return _this.toggleConsoleOptions();
      };
    })(this));
    this.rulercanvas = new RulerCanvas(this.app);
    window.addEventListener("resize", (function(_this) {
      return function() {
        return _this.windowResized();
      };
    })(this));
    this.terminal = new Terminal(this);
    window.addEventListener("message", (function(_this) {
      return function(msg) {
        var iframe;
        iframe = document.getElementById("runiframe");
        if ((iframe != null) && msg.source === iframe.contentWindow) {
          if ((msg.data != null) && typeof msg.data === "object" && msg.data.name === "recording_done") {
            return _this.recordingDone(msg.data);
          } else {
            return _this.messageReceived(msg.data);
          }
        }
      };
    })(this));
    this.command_table = {};
    this.command_id = 0;
    this.floating_window = new FloatingWindow(this.app, "run-window", this);
    this.floating_window.max_ratio = 1;
    this.initWarnings();
    this.message_listeners = {};
    this.listeners = [];
    this.project_access = new ProjectAccess(this.app, null, this);
    this.server_bar = new ServerBar(this.app);
  }

  RunWindow.prototype.initWarnings = function() {
    var fn, i, len, name, ref;
    ref = ["undefined", "nonfunction", "assign", "condition"];
    fn = (function(_this) {
      return function(name) {
        var box, err;
        try {
          localStorage.removeItem("console_warning_" + name);
        } catch (error1) {
          err = error1;
        }
        box = document.getElementById("console-options-warning-" + name);
        _this["warning_" + name] = true;
        box.checked = true;
        return box.addEventListener("change", function() {
          return _this["warning_" + name] = box.checked;
        });
      };
    })(this);
    for (i = 0, len = ref.length; i < len; i++) {
      name = ref[i];
      fn(name);
    }
  };

  RunWindow.prototype.detach = function() {
    var b, device, wincontent;
    if (this.app.project.networking) {
      return new FloatingRunWindow(this.app);
    }
    if (this.detached) {
      return this.floating_window.close();
    } else {
      device = document.getElementById("device");
      if (device != null) {
        this.detached = true;
        document.querySelector("#detach-button i").classList.remove("fa-expand");
        document.querySelector("#detach-button i").classList.add("fa-compress");
        wincontent = document.querySelector("#run-window .content");
        wincontent.innerHTML = "";
        wincontent.appendChild(device);
        wincontent.appendChild(document.getElementById("ruler"));
        b = document.querySelector(".devicecontainer").getBoundingClientRect();
        this.floating_window.resize(b.x - 5, b.y - 45, b.width + 10, b.height + 90);
        this.floating_window.show();
        this.floatingWindowResized();
        return document.getElementById("runtime").style.display = "none";
      }
    }
  };

  RunWindow.prototype.floatingWindowResized = function() {
    return this.windowResized();
  };

  RunWindow.prototype.floatingWindowClosed = function() {
    var container, device;
    if (!this.detached) {
      return;
    }
    this.detached = false;
    device = document.getElementById("device");
    if (device != null) {
      container = document.querySelector(".devicecontainer");
      container.innerHTML = "";
      container.appendChild(device);
      container.appendChild(document.getElementById("ruler"));
      document.querySelector("#detach-button i").classList.add("fa-expand");
      document.querySelector("#detach-button i").classList.remove("fa-compress");
      document.getElementById("runtime").style.display = "block";
      return this.windowResized();
    }
  };

  RunWindow.prototype.run = function() {
    var code, device, origin, src, url;
    this.app.stopStudioAudio();
    src = this.app.editor.editor.getValue();
    origin = "" + (location.origin.replace(".dev", ".io"));
    if (this.app.project.properties && this.app.project.properties.embedder_policy) {
      console.info("replacing origin to .dev");
      origin = origin.replace(".io", ".dev");
    }
    device = document.getElementById("device");
    code = this.app.project["public"] ? "" : this.app.project.code + "/";
    url = origin + "/" + this.app.project.owner.nick + "/" + this.app.project.slug + "/" + code;
    return this.app.project.savePendingChanges((function(_this) {
      return function() {
        var monitor;
        device.innerHTML = "<iframe id='runiframe' allow='autoplay " + origin + "; gamepad " + origin + "; hid " + origin + "; midi " + origin + "; camera " + origin + "; microphone " + origin + "' src='" + url + "?debug'></iframe>";
        _this.windowResized();
        document.getElementById("take-picture-button").style.display = "inline-block";
        document.getElementById("record-button").style.display = "inline-block";
        monitor = _this.app.project.language === "tiberscript_v11";
        document.getElementById("dev-overlay-button").style.display = monitor ? "inline-block" : "none";
        return _this.recordingStopped();
      };
    })(this));
  };

  RunWindow.prototype.reload = function() {
    this.terminal.clear();
    this.run();
    document.getElementById("run-button").classList.add("selected");
    document.getElementById("pause-button").classList.remove("selected");
    document.getElementById("reload-button").classList.remove("selected");
    document.getElementById("run-button-win").classList.add("selected");
    document.getElementById("pause-button-win").classList.remove("selected");
    document.getElementById("reload-button-win").classList.remove("selected");
    document.getElementById("step-forward-button").style.display = "none";
    document.getElementById("step-forward-button-win").style.display = "none";
    return this.propagate("reload");
  };

  RunWindow.prototype.play = function() {
    this.app.stopStudioAudio();
    if (document.getElementById("runiframe") != null) {
      return this.resume();
    } else {
      this.run();
      document.getElementById("run-button").classList.add("selected");
      document.getElementById("pause-button").classList.remove("selected");
      document.getElementById("reload-button").classList.remove("selected");
      document.getElementById("run-button-win").classList.add("selected");
      document.getElementById("pause-button-win").classList.remove("selected");
      document.getElementById("reload-button-win").classList.remove("selected");
      document.getElementById("step-forward-button").style.display = "none";
      document.getElementById("step-forward-button-win").style.display = "none";
      return this.propagate("play");
    }
  };

  RunWindow.prototype.pause = function() {
    var e;
    e = document.getElementById("runiframe");
    if (e != null) {
      e.contentWindow.postMessage(JSON.stringify({
        name: "pause"
      }), "*");
    }
    document.getElementById("run-button").classList.remove("selected");
    document.getElementById("pause-button").classList.add("selected");
    document.getElementById("reload-button").classList.remove("selected");
    document.getElementById("run-button-win").classList.remove("selected");
    document.getElementById("pause-button-win").classList.add("selected");
    document.getElementById("reload-button-win").classList.remove("selected");
    document.getElementById("step-forward-button").style.display = "inline-block";
    document.getElementById("step-forward-button-win").style.display = "inline-block";
    return this.propagate("pause");
  };

  RunWindow.prototype.isPaused = function() {
    return document.getElementById("pause-button").classList.contains("selected") || document.getElementById("pause-button-win").classList.contains("selected");
  };

  RunWindow.prototype.stepForward = function() {
    return this.postMessage({
      name: "step_forward"
    });
  };

  RunWindow.prototype.resume = function() {
    var e;
    e = document.getElementById("runiframe");
    if (e != null) {
      e.contentWindow.postMessage(JSON.stringify({
        name: "resume"
      }), "*");
      e.contentWindow.focus();
    }
    document.getElementById("run-button").classList.add("selected");
    document.getElementById("pause-button").classList.remove("selected");
    document.getElementById("reload-button").classList.remove("selected");
    document.getElementById("run-button-win").classList.add("selected");
    document.getElementById("pause-button-win").classList.remove("selected");
    document.getElementById("reload-button-win").classList.remove("selected");
    document.getElementById("step-forward-button").style.display = "none";
    document.getElementById("step-forward-button-win").style.display = "none";
    return this.propagate("resume");
  };

  RunWindow.prototype.resetButtons = function() {
    document.getElementById("run-button").classList.remove("selected");
    document.getElementById("pause-button").classList.add("selected");
    document.getElementById("reload-button").classList.add("selected");
    document.getElementById("run-button-win").classList.remove("selected");
    document.getElementById("pause-button-win").classList.add("selected");
    document.getElementById("reload-button-win").classList.add("selected");
    document.getElementById("step-forward-button").style.display = "none";
    return document.getElementById("step-forward-button-win").style.display = "none";
  };

  RunWindow.prototype.clear = function() {
    return this.terminal.clear();
  };

  RunWindow.prototype.toggleConsoleOptions = function() {
    var div, h;
    div = document.getElementById("console-options");
    if (div.getBoundingClientRect().height <= 41) {
      h = Math.max(145, div.firstElementChild.offsetHeight);
      div.style.height = h + "px";
      document.getElementById("terminal-view").style.top = (h + 40) + "px";
    } else {
      div.style.height = "0px";
      document.getElementById("terminal-view").style.top = "40px";
    }
    return setTimeout(((function(_this) {
      return function() {
        return _this.app.appui.runtime_splitbar.update();
      };
    })(this)), 600);
  };

  RunWindow.ERROR_SETTLE_DELAY = 3000;

  RunWindow.ERROR_FLUSH_MAX = 6000;

  RunWindow.ERROR_BUFFER_MAX = 200;

  RunWindow.prototype.updateCode = function(file, src) {
    var delay, iframe, now;
    if (this.error_buffer == null) {
      this.error_buffer = [];
    }
    now = Date.now();
    if (this.error_flush_deadline == null) {
      this.error_flush_deadline = now + RunWindow.ERROR_FLUSH_MAX;
    }
    if (this.error_check != null) {
      clearTimeout(this.error_check);
    }
    delay = Math.max(0, Math.min(RunWindow.ERROR_SETTLE_DELAY, this.error_flush_deadline - now));
    this.error_check = setTimeout(((function(_this) {
      return function() {
        return _this.flushErrorBuffer();
      };
    })(this)), delay);
    src = this.app.editor.editor.getValue();
    iframe = document.getElementById("runiframe");
    if (iframe != null) {
      return iframe.contentWindow.postMessage(JSON.stringify({
        name: "code_updated",
        file: file,
        code: src
      }), "*");
    }
  };

  RunWindow.prototype.updateSprite = function(name) {
    var data, iframe, properties, sprite;
    iframe = document.getElementById("runiframe");
    if (iframe != null) {
      sprite = this.app.project.getSprite(name);
      if (sprite != null) {
        data = sprite.saveData().split(",")[1];
        properties = {
          frames: sprite.frames.length,
          fps: sprite.fps
        };
        return iframe.contentWindow.postMessage(JSON.stringify({
          name: "sprite_updated",
          file: name,
          data: data,
          properties: properties
        }), "*");
      }
    }
  };

  RunWindow.prototype.updateMap = function(name) {
    var data, iframe, map;
    iframe = document.getElementById("runiframe");
    if (iframe != null) {
      map = this.app.project.getMap(name);
      if (map != null) {
        data = map.save();
        return iframe.contentWindow.postMessage(JSON.stringify({
          name: "map_updated",
          file: name,
          data: data
        }), "*");
      }
    }
  };

  RunWindow.prototype.windowResized = function() {
    var c, ch, cw, h, r, ratio, w;
    r = document.getElementById("device");
    c = document.getElementById("device").firstChild;
    if (this.app.project == null) {
      return;
    }
    cw = r.clientWidth;
    ch = r.clientHeight;
    ratio = {
      "4x3": 4 / 3,
      "16x9": 16 / 9,
      "2x1": 2 / 1,
      "1x1": 1 / 1
    }[this.app.project.aspect];
    if (ratio != null) {
      switch (this.app.project.orientation) {
        case "portrait":
          r = Math.min(cw, ch / ratio) / cw;
          w = cw * r;
          h = cw * r * ratio;
          break;
        case "landscape":
          r = Math.min(cw / ratio, ch) / ch;
          w = ch * r * ratio;
          h = ch * r;
          break;
        default:
          if (cw > ch) {
            r = Math.min(cw / ratio, ch) / ch;
            w = ch * r * ratio;
            h = ch * r;
          } else {
            r = Math.min(cw, ch / ratio) / cw;
            w = cw * r;
            h = cw * r * ratio;
          }
      }
    } else {
      w = cw;
      h = ch;
    }
    if (c != null) {
      c.style["margin-top"] = "0px";
      c.style.width = Math.round(cw) + "px";
      c.style.height = Math.round(ch) + "px";
    }
    return this.rulercanvas.resize(Math.round(w), Math.round(h), Math.round((ch - h) / 2));
  };

  RunWindow.prototype.flushErrorBuffer = function() {
    var buffer, err, i, key, len, seen;
    this.error_check = null;
    this.error_flush_deadline = null;
    buffer = this.error_buffer || [];
    this.error_buffer = [];
    if (this.terminal.error_lines > 0) {
      this.terminal.clear();
      this.last_console_error = null;
    }
    seen = {};
    for (i = 0, len = buffer.length; i < len; i++) {
      err = buffer[i];
      key = err.file + "|" + err.line + "|" + err.error + "|" + err.type;
      if (seen[key]) {
        continue;
      }
      seen[key] = true;
      this.logError(err);
    }
  };

  RunWindow.prototype.logError = function(err) {
    var error, key, text;
    if (this.error_check != null) {
      if (this.error_buffer == null) {
        this.error_buffer = [];
      }
      if (this.error_buffer.length < RunWindow.ERROR_BUFFER_MAX) {
        this.error_buffer.push(err);
      }
      return;
    }
    error = err.error;
    switch (err.type) {
      case "non_function":
        if (!this.warning_nonfunction) {
          return;
        }
        error = this.app.translator.get("Warning: %EXP% is not a function").replace("%EXP%", err.expression);
        this.annotateWarning(error, err);
        break;
      case "undefined_variable":
        if (!this.warning_undefined) {
          return;
        }
        error = this.app.translator.get("Warning: %EXP% is not defined, defaulting to zero").replace("%EXP%", err.expression);
        this.annotateWarning(error, err);
        break;
      case "assigning_undefined":
        if (!this.warning_assign) {
          return;
        }
        error = this.app.translator.get("Warning: %EXP% is not defined, will be initialized to an empty object").replace("%EXP%", err.expression);
        this.annotateWarning(error, err);
        break;
      case "assigning_api_variable":
        error = this.app.translator.get("Warning: overwriting global API variable '%EXP%'").replace("%EXP%", err.expression);
        this.annotateWarning(error, err);
        break;
      case "assignment_as_condition":
        if (!this.warning_condition) {
          return;
        }
        error = this.app.translator.get("Warning: assignment in a condition ; to check equality, use '=='");
        this.annotateWarning(error, err);
    }
    key = err.file + "|" + err.line + "|" + error;
    if (key === this.last_console_error) {
      return;
    }
    this.last_console_error = key;
    if (err.line != null) {
      if (err.file && typeof err.file === "string") {
        err.file = err.file.replace(/\-/g, "/");
        text = this.app.translator.get("%ERROR%, in file \"%FILE%\" at line %LINE%");
        if (err.column) {
          text += ", column %COLUMN%";
        }
        return this.terminal.error(text.replace("%ERROR%", error).replace("%FILE%", err.file).replace("%LINE%", err.line).replace("%COLUMN%", err.column));
      } else {
        text = this.app.translator.get("%ERROR%, at line %LINE%");
        if (err.column) {
          text += ", column %COLUMN%";
        }
        return this.terminal.error(text.replace("%ERROR%", error).replace("%LINE%", err.line).replace("%COLUMN%", err.column));
      }
    } else {
      return this.terminal.error("" + error);
    }
  };

  RunWindow.prototype.annotateWarning = function(warning, info) {
    var source;
    source = this.app.project.getSource(info.file);
    if (source != null) {
      if (source.annotations == null) {
        source.annotations = [];
      }
      source.annotations.push({
        row: info.line - 1,
        column: info.column - 1,
        type: "warning",
        text: warning
      });
      return this.app.project.notifyListeners("annotations");
    }
  };

  RunWindow.prototype.keepTranslations = function(data) {
    var base, k, lang, project, t, v, words;
    if ((data == null) || typeof data !== "object" || (this.app.project == null)) {
      return;
    }
    project = this.app.project;
    if (this.translations_waiting == null) {
      this.translations_waiting = {};
    }
    for (lang in data) {
      words = data[lang];
      if (!(typeof words === "object")) {
        continue;
      }
      t = ((base = this.translations_waiting)[lang] != null ? base[lang] : base[lang] = {});
      for (k in words) {
        v = words[k];
        if (typeof v === "string") {
          t[k] = v;
        }
      }
    }
    if (this.translations_timer != null) {
      clearTimeout(this.translations_timer);
    }
    this.translations_timer = setTimeout(((function(_this) {
      return function() {
        var asset, waiting, write;
        _this.translations_timer = null;
        waiting = _this.translations_waiting;
        _this.translations_waiting = {};
        asset = typeof project.getAsset === "function" ? project.getAsset("tiber_translations") : void 0;
        write = function(all) {
          for (lang in waiting) {
            words = waiting[lang];
            if (all[lang] == null) {
              all[lang] = {};
            }
            for (k in words) {
              v = words[k];
              all[lang][k] = v;
            }
          }
          return _this.app.client.sendRequest({
            name: "write_project_file",
            project: project.id,
            file: "assets/tiber_translations.json",
            content: JSON.stringify(all, null, 1)
          }, function(msg) {
            return typeof project.updateAssetList === "function" ? project.updateAssetList() : void 0;
          });
        };
        if (asset != null) {
          return fetch(project.getFullURL() + "assets/tiber_translations.json?v=" + Date.now()).then(function(r) {
            return r.json();
          }).then(function(all) {
            return write(all || {});
          })["catch"](function() {
            return write({});
          });
        } else {
          return write({});
        }
      };
    })(this)), 2000);
  };

  RunWindow.prototype.keepTiberLibrary = function(msg) {
    if ((this.app.project == null) || typeof msg.library !== "string") {
      return;
    }
    this.app.client.sendRequest({
      name: "save_tiber_library",
      project: this.app.project.id,
      file: msg.file || "main",
      library: msg.library
    }, (function(_this) {
      return function(reply) {
        var ref, what;
        if (reply.error != null) {
          return _this.terminal.echo("Tiber.create: " + reply.error);
        } else {
          what = (reply.exports != null) && reply.exports.length > 0 ? reply.exports.join(", ") : "nothing yet (a library gives what it exports)";
          _this.terminal.echo("Tiber." + reply.library + " kept on this computer (version " + reply.version + "): any of your TiberScript projects reaches it. It exports " + what + ".");
          return (ref = _this.app.lib_manager) != null ? typeof ref.tiberLibrariesChanged === "function" ? ref.tiberLibrariesChanged() : void 0 : void 0;
        }
      };
    })(this));
  };

  RunWindow.prototype.messageReceived = function(msg) {
    var c, e, err, iframe, source;
    try {
      msg = JSON.parse(msg);
      switch (msg.name) {
        case "error":
          if (msg.data) {
            this.logError(msg.data);
            if (this.app.editor.selected_source === msg.data.file) {
              source = this.app.project.getSource(msg.data.file);
              if ((source != null) && msg.data.error) {
                source.annotations = [
                  {
                    row: msg.data.line - 1,
                    column: msg.data.column - 1,
                    type: "error",
                    text: msg.data.error
                  }
                ];
                return this.app.project.notifyListeners("annotations");
              }
            }
          }
          break;
        case "compile_success":
          this.last_console_error = null;
          source = this.app.project.getSource(msg.file);
          if (source != null) {
            if ((source.annotations != null) && source.annotations.length > 0) {
              source.annotations = [];
              return this.app.project.notifyListeners("annotations");
            }
          }
          break;
        case "log":
          return this.terminal.echo(msg.data);
        case "output":
          if (msg.data != null) {
            if (msg.id && (this.command_table[msg.id] != null)) {
              c = this.command_table[msg.id];
              this.command_table[msg.id] = null;
              return c(msg.data);
            } else {
              return this.terminal.echo(msg.data);
            }
          }
          break;
        case "focus":
          e = document.getElementById("runiframe");
          if (e != null) {
            return e.contentWindow.focus();
          }
          break;
        case "picture_taken":
          return this.showPicture(msg.data);
        case "tiber_translations":
          return this.keepTranslations(msg.data);
        case "tiber_library":
          return this.keepTiberLibrary(msg);
        case "recording_started":
          return this.recordingStarted(msg.data);
        case "code_paused":
          return this.pause();
        case "exit":
          return this.exit();
        case "started":
          this.propagate("started");
          if (this.pending_command != null) {
            iframe = document.getElementById("runiframe");
            if (iframe != null) {
              if (this.pending_command.output_callback != null) {
                this.command_table[this.command_id] = this.pending_command.output_callback;
              }
              iframe.contentWindow.postMessage(JSON.stringify({
                name: "command",
                line: this.pending_command.command,
                id: this.pending_command.output_callback != null ? this.command_id++ : void 0
              }), "*");
            }
            return this.pending_command = null;
          }
          break;
        case "time_machine":
          return this.app.debug.time_machine.messageReceived(msg);
        case "tiber_online":
          return this.onlineRequested(msg);
        default:
          if ((msg.name != null) && (this.message_listeners[msg.name] != null)) {
            return this.message_listeners[msg.name](msg);
          } else {
            return this.project_access.messageReceived(msg);
          }
      }
    } catch (error1) {
      err = error1;
    }
  };

  RunWindow.prototype.runCommand = function(command, output_callback) {
    var iframe, parser;
    this.nesting = 0;
    if (command.trim().length === 0) {
      return;
    }
    if ((this.app.project != null) && this.app.project.language.startsWith("microscript")) {
      if (this.multiline != null) {
        this.multiline += "\n" + command;
        command = this.multiline;
      }
      parser = new Parser(command);
      parser.parse();
      if (parser.error_info) {
        this.nesting = parser.nesting;
        if (parser.unexpected_eof) {
          this.multiline = command;
        } else {
          this.multiline = null;
          this.logError(parser.error_info);
        }
        return;
      } else {
        this.nesting = 0;
        this.multiline = null;
      }
    }
    iframe = document.getElementById("runiframe");
    if (iframe != null) {
      if (output_callback != null) {
        this.command_table[this.command_id] = output_callback;
      }
      return iframe.contentWindow.postMessage(JSON.stringify({
        name: "command",
        line: command,
        id: output_callback != null ? this.command_id++ : void 0
      }), "*");
    } else {
      this.pending_command = {
        command: command,
        output_callback: output_callback
      };
      return this.play();
    }
  };

  RunWindow.prototype.projectOpened = function() {
    var iframe;
    iframe = document.getElementById("runiframe");
    if (iframe != null) {
      iframe.parentElement.removeChild(iframe);
    }
    this.terminal.clear();
    this.updateServerBar();
    this.app.appui.server_splitbar.update();
    return this.app.appui.debug_splitbar.update();
  };

  RunWindow.prototype.onlineRequested = function(msg) {
    var box, project;
    project = this.app.project;
    if (project == null) {
      return;
    }
    if (!project.networking) {
      this.app.options.networkingChanged(true);
      box = document.getElementById("projectoption-networking");
      if (box != null) {
        box.checked = true;
      }
    }
    if (this.server_bar.running) {
      return;
    }
    if ((this.server_bar.started_at != null) && Date.now() - this.server_bar.started_at < 15000) {
      return;
    }
    this.server_bar.started_at = Date.now();
    return this.server_bar.startServer(true);
  };

  RunWindow.prototype.updateServerBar = function() {
    if ((this.app.project != null) && this.app.project.networking) {
      document.getElementById("runtime").classList.add("server-open");
      document.querySelector("#detach-button i").classList.remove("fa-window-restore");
      document.querySelector("#detach-button i").classList.add("fa-table");
    } else {
      document.getElementById("runtime").classList.remove("server-open");
      document.querySelector("#detach-button i").classList.add("fa-window-restore");
      document.querySelector("#detach-button i").classList.remove("fa-table");
    }
    return this.server_bar.update(this.app.project);
  };

  RunWindow.prototype.projectClosed = function() {
    var i, iframe, len, list, w;
    this.floating_window.close();
    iframe = document.getElementById("runiframe");
    if (iframe != null) {
      iframe.parentElement.removeChild(iframe);
    }
    document.getElementById("take-picture-button").style.display = "none";
    document.getElementById("record-button").style.display = "none";
    document.getElementById("dev-overlay-button").style.display = "none";
    this.recordingStopped();
    this.hideAll();
    this.server_bar.update(null);
    list = document.querySelectorAll(".fw-run");
    for (i = 0, len = list.length; i < len; i++) {
      w = list[i];
      if (w.parentNode != null) {
        w.parentNode.removeChild(w);
      }
    }
    document.querySelector("#runtime-server-view").innerHTML = "";
    this.app.appui.server_splitbar.closed1 = true;
  };

  RunWindow.prototype.hideQRCode = function() {
    if (this.qrcode != null) {
      document.body.removeChild(this.qrcode);
      return this.qrcode = null;
    }
  };

  RunWindow.prototype.showQRCode = function() {
    var qrcode, url;
    if (this.app.project != null) {
      if (this.qrcode != null) {
        return this.hideQRCode();
      } else {
        url = location.origin.replace(".dev", ".io") + "/";
        url += this.app.project.owner.nick + "/";
        url += this.app.project.slug + "/";
        if (!this.app.project["public"]) {
          url += this.app.project.code + "/";
        }
        return qrcode = QRCode.toDataURL(url, {
          margin: 2,
          scale: 8
        }, (function(_this) {
          return function(err, url) {
            var img;
            if ((err == null) && (url != null)) {
              img = new Image;
              img.src = url;
              return img.onload = function() {
                var b;
                b = document.getElementById("qrcode-button").getBoundingClientRect();
                img.style.position = "absolute";
                img.style.top = (b.y + b.height + 20) + "px";
                img.style.left = (Math.min(b.x + b.width / 2 - 132, window.innerWidth - img.width - 10)) + "px";
                img.style["z-index"] = 20;
                _this.qrcode = img;
                _this.qrcode.addEventListener("click", function() {
                  return _this.showQRCode();
                });
                return document.body.appendChild(_this.qrcode);
              };
            }
          };
        })(this));
      }
    }
  };

  RunWindow.prototype.captureSettings = function() {
    var err, s;
    s = null;
    try {
      s = JSON.parse(localStorage.getItem("capture_settings"));
    } catch (error1) {
      err = error1;
    }
    s = s || {};
    if (s.picture == null) {
      s.picture = 3840;
    }
    if (s.video == null) {
      s.video = 1920;
    }
    if (s.shape == null) {
      s.shape = "16x9";
    }
    if (s.sound == null) {
      s.sound = true;
    }
    return s;
  };

  RunWindow.prototype.saveCaptureSettings = function(s) {
    var err;
    try {
      return localStorage.setItem("capture_settings", JSON.stringify(s));
    } catch (error1) {
      err = error1;
    }
  };

  RunWindow.prototype.takePicture = function() {
    var iframe;
    iframe = document.getElementById("runiframe");
    if (iframe != null) {
      return iframe.contentWindow.postMessage(JSON.stringify({
        name: "take_picture",
        long_side: this.captureSettings().picture
      }), "*");
    }
  };

  RunWindow.prototype.recordButton = function() {
    if (this.recording != null) {
      return this.stopRecording();
    } else if (this.record_menu != null) {
      return this.hideRecordMenu();
    } else {
      return this.showRecordMenu();
    }
  };

  RunWindow.prototype.showRecordMenu = function() {
    var div, el, fn, i, len, option, ref, s, t;
    this.hideAll();
    s = this.captureSettings();
    t = (function(_this) {
      return function(x) {
        return _this.app.translator.get(x);
      };
    })(this);
    this.record_menu = div = document.createElement("div");
    div.className = "capture-panel record-menu";
    option = function(key, value, label) {
      return "<div class=\"cp-opt " + (s[key] === value ? "on" : "") + "\" data-key=\"" + key + "\" data-value=\"" + value + "\">" + label + "</div>";
    };
    div.innerHTML = "<div class=\"cp-title\"><i class=\"fas fa-video\"></i> " + (t("Record a video")) + "</div>\n<div class=\"cp-row\"><span>" + (t("Quality")) + "</span>\n  " + (option("video", 1920, "1080p")) + (option("video", 2560, "1440p")) + (option("video", 3840, "4K")) + "\n</div>\n<div class=\"cp-row\"><span>" + (t("Shape")) + "</span>\n  " + (option("shape", "16x9", "16:9")) + (option("shape", "window", t("as the window"))) + "\n</div>\n<div class=\"cp-row\"><span>" + (t("Sound")) + "</span>\n  " + (option("sound", true, t("on"))) + (option("sound", false, t("off"))) + "\n</div>\n<div class=\"cp-note\">60 fps · " + (t("MP4 where the browser can, else WebM")) + " · " + (t("click the red button again to stop")) + "</div>\n<div class=\"cp-buttons\">\n  <div class=\"cp-btn cp-ghost\" data-act=\"close\">" + (t("Cancel")) + "</div>\n  <div class=\"cp-btn cp-rec\" data-act=\"start\"><i class=\"fas fa-circle\"></i> " + (t("Start recording")) + "</div>\n</div>";
    ref = div.querySelectorAll(".cp-opt");
    fn = (function(_this) {
      return function(el) {
        return el.addEventListener("click", function() {
          var j, len1, o, ref1, results, v;
          v = el.dataset.value;
          v = v === "true" ? true : v === "false" ? false : /^\d+$/.test(v) ? parseInt(v) : v;
          s[el.dataset.key] = v;
          _this.saveCaptureSettings(s);
          ref1 = div.querySelectorAll(".cp-opt[data-key='" + el.dataset.key + "']");
          results = [];
          for (j = 0, len1 = ref1.length; j < len1; j++) {
            o = ref1[j];
            results.push(o.classList.toggle("on", o === el));
          }
          return results;
        });
      };
    })(this);
    for (i = 0, len = ref.length; i < len; i++) {
      el = ref[i];
      fn(el);
    }
    div.querySelector("[data-act=close]").addEventListener("click", (function(_this) {
      return function() {
        return _this.hideRecordMenu();
      };
    })(this));
    div.querySelector("[data-act=start]").addEventListener("click", (function(_this) {
      return function() {
        _this.hideRecordMenu();
        return _this.startRecording();
      };
    })(this));
    return this.placePanel(div, "record-button");
  };

  RunWindow.prototype.hideRecordMenu = function() {
    if (this.record_menu != null) {
      this.record_menu.remove();
      return this.record_menu = null;
    }
  };

  RunWindow.prototype.placePanel = function(div, anchor) {
    var b, width;
    document.body.appendChild(div);
    b = document.getElementById(anchor).getBoundingClientRect();
    width = div.offsetWidth;
    div.style.top = (b.y + b.height + 14) + "px";
    return div.style.left = (Math.max(10, Math.min(b.x + b.width / 2 - width / 2, window.innerWidth - width - 10))) + "px";
  };

  RunWindow.prototype.startRecording = function() {
    var button, iframe, s;
    iframe = document.getElementById("runiframe");
    if (iframe == null) {
      return;
    }
    s = this.captureSettings();
    this.recording = {
      starting: true
    };
    button = document.getElementById("record-button");
    button.classList.add("recording");
    iframe.contentWindow.postMessage(JSON.stringify({
      name: "start_recording",
      long_side: s.video,
      aspect: s.shape === "16x9" ? "16x9" : void 0,
      audio: s.sound,
      fps: 60
    }), "*");
    return iframe.focus();
  };

  RunWindow.prototype.recordingStarted = function(info) {
    var time;
    if ((info != null) && (info.error != null)) {
      this.recordingStopped();
      this.app.appui.showNotification(info.error);
      return;
    }
    this.recording = {
      start: Date.now(),
      info: info
    };
    if (this.record_timer != null) {
      clearInterval(this.record_timer);
    }
    time = document.getElementById("record-time");
    this.record_timer = setInterval(((function(_this) {
      return function() {
        var ref, s;
        if (((ref = _this.recording) != null ? ref.start : void 0) == null) {
          return;
        }
        s = Math.floor((Date.now() - _this.recording.start) / 1000);
        return time.innerText = " " + (Math.floor(s / 60)) + ":" + (("0" + (s % 60)).slice(-2));
      };
    })(this)), 250);
    return document.getElementById("record-button").title = (this.app.translator.get("Stop recording")) + " · " + info.width + "×" + info.height;
  };

  RunWindow.prototype.stopRecording = function() {
    var iframe;
    iframe = document.getElementById("runiframe");
    if (iframe != null) {
      iframe.contentWindow.postMessage(JSON.stringify({
        name: "stop_recording"
      }), "*");
    }
    return document.getElementById("record-time").innerText = " …";
  };

  RunWindow.prototype.recordingStopped = function() {
    var button, time;
    this.recording = null;
    if (this.record_timer != null) {
      clearInterval(this.record_timer);
    }
    this.record_timer = null;
    button = document.getElementById("record-button");
    if (button != null) {
      button.classList.remove("recording");
      button.title = this.app.translator.get("Record a video");
    }
    time = document.getElementById("record-time");
    if (time != null) {
      return time.innerText = "";
    }
  };

  RunWindow.prototype.recordingDone = function(data) {
    this.recordingStopped();
    if ((data.blob == null) || data.blob.size === 0) {
      return;
    }
    return this.showVideo(data);
  };

  RunWindow.prototype.hidePicture = function() {
    var ref;
    if (this.picture != null) {
      if ((ref = this.picture.querySelector("video")) != null) {
        ref.pause();
      }
      if (this.picture_url != null) {
        URL.revokeObjectURL(this.picture_url);
      }
      this.picture_url = null;
      this.picture.remove();
      return this.picture = null;
    }
  };

  RunWindow.prototype.capturePanel = function(title, anchor) {
    var div;
    this.hidePicture();
    this.hideRecordMenu();
    this.picture = div = document.createElement("div");
    div.className = "capture-panel";
    div.innerHTML = "<div class=\"cp-title\">" + title + "<i class=\"fas fa-times cp-x\"></i></div><div class=\"cp-media\"></div><div class=\"cp-info\"></div><div class=\"cp-buttons\"></div>";
    div.querySelector(".cp-x").addEventListener("click", (function(_this) {
      return function() {
        return _this.hidePicture();
      };
    })(this));
    this.placePanel(div, anchor);
    return div;
  };

  RunWindow.prototype.panelButton = function(div, label, icon, cls, action) {
    var b;
    b = document.createElement("div");
    b.className = "cp-btn " + (cls || "");
    b.innerHTML = "<i class=\"fas " + icon + "\"></i> " + label;
    b.addEventListener("click", (function(_this) {
      return function() {
        return action(b);
      };
    })(this));
    div.querySelector(".cp-buttons").appendChild(b);
    return b;
  };

  RunWindow.prototype.showPicture = function(data) {
    var div, img, t;
    t = (function(_this) {
      return function(x) {
        return _this.app.translator.get(x);
      };
    })(this);
    div = this.capturePanel("<i class=\"fas fa-camera\"></i> " + (t("Picture")), "take-picture-button");
    img = new Image;
    img.src = data;
    div.querySelector(".cp-media").appendChild(img);
    img.onload = (function(_this) {
      return function() {
        var kb, size;
        kb = Math.round(data.length * 0.75 / 1024);
        size = kb > 1024 ? ((kb / 1024).toFixed(1)) + " MB" : kb + " KB";
        div.querySelector(".cp-info").innerText = img.naturalWidth + " × " + img.naturalHeight + " · PNG · " + size;
        return _this.placePanel(div, "take-picture-button");
      };
    })(this);
    this.panelButton(div, t("Save picture"), "fa-download", "cp-save", (function(_this) {
      return function(b) {
        return _this.savePicture(data, b);
      };
    })(this));
    return this.panelButton(div, t("Set as project poster"), "fa-image", "", (function(_this) {
      return function(b) {
        return _this.setAsPoster(data, b);
      };
    })(this));
  };

  RunWindow.prototype.showVideo = function(data) {
    var codec, div, ext, mb, secs, t, url, video;
    t = (function(_this) {
      return function(x) {
        return _this.app.translator.get(x);
      };
    })(this);
    div = this.capturePanel("<i class=\"fas fa-video\"></i> " + (t("Video")), "record-button");
    this.picture_url = url = URL.createObjectURL(data.blob);
    video = document.createElement("video");
    video.src = url;
    video.controls = true;
    video.playsInline = true;
    div.querySelector(".cp-media").appendChild(video);
    ext = data.type.indexOf("mp4") >= 0 ? "mp4" : "webm";
    mb = (data.blob.size / 1048576).toFixed(1);
    codec = (data.codec.split("codecs=")[1] || "").split(",")[0].split(".")[0];
    secs = Math.round(data.duration);
    div.querySelector(".cp-info").innerText = data.width + " × " + data.height + " · 60 fps · " + (ext.toUpperCase()) + (codec ? " " + codec : "") + " · " + (Math.floor(secs / 60)) + ":" + (("0" + (secs % 60)).slice(-2)) + " · " + mb + " MB";
    video.preload = "auto";
    video.onloadedmetadata = (function(_this) {
      return function() {
        if (isFinite(video.duration)) {
          video.currentTime = Math.min(0.5, video.duration / 2);
        }
        return _this.placePanel(div, "record-button");
      };
    })(this);
    this.panelButton(div, t("Save video"), "fa-download", "cp-save", (function(_this) {
      return function() {
        var link;
        link = document.createElement("a");
        link.href = url;
        link.download = _this.app.project.slug + "-" + (_this.stamp()) + "." + ext;
        return link.click();
      };
    })(this));
    return this.panelButton(div, t("This frame as a picture"), "fa-camera", "", (function(_this) {
      return function() {
        var canvas;
        canvas = document.createElement("canvas");
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        canvas.getContext("2d").drawImage(video, 0, 0);
        return _this.showPicture(canvas.toDataURL("image/png"));
      };
    })(this));
  };

  RunWindow.prototype.stamp = function() {
    var d, pad;
    d = new Date();
    pad = function(n) {
      return ("0" + n).slice(-2);
    };
    return "" + (d.getFullYear()) + (pad(d.getMonth() + 1)) + (pad(d.getDate())) + "-" + (pad(d.getHours())) + (pad(d.getMinutes())) + (pad(d.getSeconds()));
  };

  RunWindow.prototype.savePicture = function(data, button) {
    var link;
    link = document.createElement("a");
    link.setAttribute("href", data);
    link.setAttribute("download", this.app.project.slug + "-" + (this.stamp()) + ".png");
    link.click();
    return button.classList.add("done");
  };

  RunWindow.prototype.setAsPoster = function(data, button) {
    var img;
    button.classList.add("done");
    img = new Image;
    img.src = data;
    return img.onload = (function(_this) {
      return function() {
        var H, W, canvas, ctx, poster, r, sctx, sh, source, step, sw, target;
        W = 1920;
        H = 1080;
        canvas = document.createElement("canvas");
        canvas.width = W;
        canvas.height = H;
        ctx = canvas.getContext("2d");
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.fillStyle = "#000";
        ctx.fillRect(0, 0, W, H);
        source = img;
        sw = img.width;
        sh = img.height;
        target = Math.max(W / sw, H / sh);
        while (target < 0.5) {
          step = document.createElement("canvas");
          step.width = Math.round(sw / 2);
          step.height = Math.round(sh / 2);
          sctx = step.getContext("2d");
          sctx.imageSmoothingQuality = "high";
          sctx.drawImage(source, 0, 0, step.width, step.height);
          source = step;
          sw = step.width;
          sh = step.height;
          target = Math.max(W / sw, H / sh);
        }
        if (img.width < img.height) {
          r = H / sh;
          ctx.drawImage(source, W / 2 - sw * r / 2, 0, sw * r, H);
        } else {
          r = Math.max(W / sw, H / sh);
          ctx.drawImage(source, W / 2 - sw * r / 2, H / 2 - sh * r / 2, sw * r, sh * r);
        }
        data = canvas.toDataURL("image/png").split(",")[1];
        poster = _this.app.project.getSprite("poster");
        return _this.app.client.sendRequest({
          name: "write_project_file",
          project: _this.app.project.id,
          file: "sprites/poster.png",
          properties: {
            frames: 1,
            fps: 5
          },
          content: data
        }, function(msg) {
          _this.app.project.updateSpriteList();
          if (poster != null) {
            poster.reload();
          }
          return _this.app.appui.showNotification(_this.app.translator.get("The project poster is set: 1920 × 1080"));
        });
      };
    })(this);
  };

  RunWindow.prototype.hideAll = function() {
    this.hideQRCode();
    this.hidePicture();
    return this.hideRecordMenu();
  };

  RunWindow.prototype.exit = function() {
    this.projectClosed();
    document.getElementById("run-button").classList.remove("selected");
    document.getElementById("pause-button").classList.remove("selected");
    document.getElementById("reload-button").classList.remove("selected");
    document.getElementById("run-button-win").classList.remove("selected");
    document.getElementById("pause-button-win").classList.remove("selected");
    document.getElementById("reload-button-win").classList.remove("selected");
    return this.propagate("exit");
  };

  RunWindow.prototype.postMessage = function(data) {
    var iframe;
    iframe = document.getElementById("runiframe");
    if (iframe != null) {
      return iframe.contentWindow.postMessage(JSON.stringify(data), "*");
    }
  };

  RunWindow.prototype.addMessageListener = function(name, callback) {
    return this.message_listeners[name] = callback;
  };

  RunWindow.prototype.toggleTunables = function() {
    if (this.tunables_panel != null) {
      return this.closeTunables();
    } else {
      return this.openTunables();
    }
  };

  RunWindow.prototype.openTunables = function() {
    this.message_listeners["tiber_tunables"] = (function(_this) {
      return function(msg) {
        return _this.showTunables(msg.list || []);
      };
    })(this);
    this.tunables_panel = document.createElement("div");
    this.tunables_panel.classList.add("tunables-panel");
    this.tunables_panel.innerHTML = "<h4><span>Tunable values</span><span class='tunables-save-all' title='Write every changed value into the code'>write all to code</span></h4><div class='tunables-list'><div class='tunables-empty'>Asking the game...</div></div>";
    this.tunables_panel.querySelector(".tunables-save-all").addEventListener("click", (function(_this) {
      return function() {
        return _this.writeAllTunables();
      };
    })(this));
    document.body.appendChild(this.tunables_panel);
    this.placeTunables();
    this.tunables_place = (function(_this) {
      return function() {
        return _this.placeTunables();
      };
    })(this);
    window.addEventListener("resize", this.tunables_place);
    document.getElementById("code-tunables").classList.add("open");
    this.tunables_waiting = setTimeout(((function(_this) {
      return function() {
        var empty, ref;
        empty = (ref = _this.tunables_panel) != null ? ref.querySelector(".tunables-empty") : void 0;
        if (empty != null) {
          return empty.innerHTML = "Run the game, and the values it marks <b>export</b> show here, live.";
        }
      };
    })(this)), 1500);
    this.tunables_changed = {};
    this.tunables_rows = {};
    this.postMessage({
      name: "tiber",
      op: "tunables"
    });
    return this.tunables_timer = setInterval(((function(_this) {
      return function() {
        return _this.postMessage({
          name: "tiber",
          op: "tunables"
        });
      };
    })(this)), 1000);
  };

  RunWindow.prototype.closeTunables = function() {
    var ref;
    if (this.tunables_timer != null) {
      clearInterval(this.tunables_timer);
    }
    this.tunables_timer = null;
    if ((this.tunables_panel != null) && (this.tunables_panel.parentElement != null)) {
      this.tunables_panel.parentElement.removeChild(this.tunables_panel);
    }
    this.tunables_panel = null;
    if (this.tunables_waiting != null) {
      clearTimeout(this.tunables_waiting);
    }
    if (this.tunables_place != null) {
      window.removeEventListener("resize", this.tunables_place);
    }
    this.tunables_place = null;
    return (ref = document.getElementById("code-tunables")) != null ? ref.classList.remove("open") : void 0;
  };

  RunWindow.prototype.placeTunables = function() {
    var button, left, r, width;
    if (this.tunables_panel == null) {
      return;
    }
    button = document.getElementById("code-tunables");
    r = button.getBoundingClientRect();
    width = 300;
    left = Math.max(8, Math.min(window.innerWidth - width - 8, r.right - width));
    this.tunables_panel.style.left = left + "px";
    this.tunables_panel.style.top = (r.bottom + 4) + "px";
    return this.tunables_panel.style.maxHeight = (Math.max(120, window.innerHeight - r.bottom - 24)) + "px";
  };

  RunWindow.prototype.showTunables = function(list) {
    var box, empty, i, len, row, t;
    if (this.tunables_panel == null) {
      return;
    }
    box = this.tunables_panel.querySelector(".tunables-list");
    if (list.length === 0) {
      box.innerHTML = "<div class='tunables-empty'>Nothing is exported yet. Inside an archetype or a data block, <b>export speed = 2</b> puts it here.</div>";
      this.tunables_rows = {};
      return;
    }
    empty = box.querySelector(".tunables-empty");
    if (empty != null) {
      box.removeChild(empty);
    }
    for (i = 0, len = list.length; i < len; i++) {
      t = list[i];
      if (typeof t.value !== "number") {
        continue;
      }
      row = this.tunables_rows[t.name];
      if (row == null) {
        row = this.makeTunableRow(t);
        this.tunables_rows[t.name] = row;
        box.appendChild(row.div);
      }
      row.info = t;
      if (!row.dragging && document.activeElement !== row.number) {
        row.number.value = t.value;
        row.slider.value = t.value;
      }
    }
  };

  RunWindow.prototype.makeTunableRow = function(t) {
    var div, head, name, number, row, save, send, slider, span;
    div = document.createElement("div");
    div.classList.add("tunable");
    head = document.createElement("div");
    head.classList.add("tunable-head");
    name = document.createElement("span");
    name.classList.add("tunable-name");
    name.innerText = t.name;
    name.title = "" + t.name + (t.file ? ' (' + t.file + ', line ' + t.line + ')' : '');
    number = document.createElement("input");
    number.type = "number";
    number.step = "any";
    save = document.createElement("span");
    save.classList.add("tunable-save");
    save.innerHTML = "<i class='fas fa-file-import'></i>";
    save.title = "Write this value into the code";
    head.appendChild(name);
    head.appendChild(number);
    head.appendChild(save);
    slider = document.createElement("input");
    slider.type = "range";
    span = Math.max(1, Math.abs(t.value) * 2);
    slider.min = t.value >= 0 ? 0 : -span;
    slider.max = span;
    slider.step = Number.isInteger(t.value) && span >= 10 ? 1 : span / 200;
    div.appendChild(head);
    div.appendChild(slider);
    row = {
      div: div,
      number: number,
      slider: slider,
      info: t,
      dragging: false
    };
    send = (function(_this) {
      return function(v) {
        v = parseFloat(v);
        if (isNaN(v)) {
          return;
        }
        _this.tunables_changed[row.info.name] = {
          info: row.info,
          value: v
        };
        return _this.postMessage({
          name: "tiber",
          op: "set",
          tunable: row.info.name,
          value: v
        });
      };
    })(this);
    slider.addEventListener("input", (function(_this) {
      return function() {
        number.value = slider.value;
        return send(slider.value);
      };
    })(this));
    slider.addEventListener("mousedown", (function(_this) {
      return function() {
        return row.dragging = true;
      };
    })(this));
    slider.addEventListener("mouseup", (function(_this) {
      return function() {
        return row.dragging = false;
      };
    })(this));
    number.addEventListener("change", (function(_this) {
      return function() {
        slider.value = number.value;
        return send(number.value);
      };
    })(this));
    save.addEventListener("click", (function(_this) {
      return function() {
        return _this.writeTunable(row.info, parseFloat(number.value));
      };
    })(this));
    return row;
  };

  RunWindow.prototype.writeAllTunables = function() {
    var c, name, ref;
    ref = this.tunables_changed;
    for (name in ref) {
      c = ref[name];
      this.writeTunable(c.info, c.value);
    }
    return this.tunables_changed = {};
  };

  RunWindow.prototype.writeTunable = function(info, value) {
    var Range, current, field, lines, m, re, session, source, text;
    if (!info.file || !info.line || isNaN(value)) {
      return;
    }
    source = this.app.project.getSource(info.file);
    if (source == null) {
      return;
    }
    field = info.field || info.name.split(".").pop();
    text = Number.isInteger(value) ? String(value) : String(Math.round(value * 10000) / 10000);
    re = new RegExp("^(\\s*export\\s+" + field + "\\s*=\\s*)([^\\n]*?)(\\s*(//.*)?)$");
    lines = source.content.split("\n");
    if ((lines[info.line - 1] == null) || !re.test(lines[info.line - 1])) {
      return;
    }
    if (this.app.editor.selected_source !== info.file) {
      this.app.editor.setSelectedSource(info.file);
    }
    session = this.app.editor.editor.getSession();
    current = session.getLine(info.line - 1);
    m = re.exec(current);
    if (m == null) {
      return;
    }
    Range = ace.require("ace/range").Range;
    return session.replace(new Range(info.line - 1, m[1].length, info.line - 1, m[1].length + m[2].length), text);
  };

  RunWindow.prototype.addListener = function(callback) {
    return this.listeners.push(callback);
  };

  RunWindow.prototype.propagate = function(event) {
    var i, l, len, ref, results;
    ref = this.listeners;
    results = [];
    for (i = 0, len = ref.length; i < len; i++) {
      l = ref[i];
      results.push(l(event));
    }
    return results;
  };

  return RunWindow;

})();

this.ServerBar = (function() {
  function ServerBar(app) {
    this.app = app;
    document.getElementById("start-server-button").addEventListener("click", (function(_this) {
      return function() {
        return _this.startServer(true);
      };
    })(this));
    document.getElementById("start-server-tab-button").addEventListener("click", (function(_this) {
      return function() {
        return _this.startServer(false);
      };
    })(this));
    document.getElementById("stop-server-button").addEventListener("click", (function(_this) {
      return function() {
        return _this.stopServer();
      };
    })(this));
  }

  ServerBar.prototype.update = function(project1) {
    this.project = project1;
    if ((this.project != null) && this.project.networking) {
      if (this.watcher != null) {
        this.watcher.stop();
      }
      this.watcher = new ServerWatcher(this.app, this);
    } else if (this.watcher != null) {
      this.watcher.stop();
      delete this.watcher;
    }
    return this.forced_stop = false;
  };

  ServerBar.prototype.setStatus = function(status, message) {
    this.running = status === "running" && !this.forced_stop;
    if (status === "running" && !this.forced_stop) {
      document.querySelector("#serverbar .status").classList.add("running");
      document.getElementById("start-server-button").style.display = "none";
      document.getElementById("start-server-tab-button").style.display = "none";
      document.getElementById("stop-server-button").style.display = "inline-block";
    } else {
      document.querySelector("#serverbar .status").classList.remove("running");
      document.getElementById("start-server-button").style.display = "inline-block";
      document.getElementById("start-server-tab-button").style.display = "inline-block";
      document.getElementById("stop-server-button").style.display = "none";
    }
    return document.querySelector("#serverbar .status-info").innerText = message;
  };

  ServerBar.prototype.startServer = function(embedded) {
    var iframe, parent, url;
    this.forced_stop = false;
    if (this.app.project != null) {
      url = dev_domain + "/";
      url += this.app.project.owner.nick + "/";
      url += this.app.project.slug + "/";
      if (!this.app.project["public"]) {
        url += this.app.project.code + "/";
      }
      url += "?server";
      if (!embedded) {
        return this.server_tab = window.open(url);
      } else {
        parent = document.getElementById("runtime-server-view");
        parent.style.overflow = "hidden";
        iframe = "<iframe src=\"" + url + "\" style=\"position: absolute ; top: 0 ; left: 0 ; width: 100% ; height: 100% ; border: none ;\"></iframe>";
        parent.innerHTML = iframe;
        this.app.appui.server_splitbar.closed1 = false;
        this.app.appui.server_splitbar.update();
        return this.app.appui.debug_splitbar.update();
      }
    }
  };

  ServerBar.prototype.stopServer = function() {
    document.getElementById("runtime-server-view").innerHTML = "";
    this.app.appui.server_splitbar.closed1 = true;
    this.app.appui.server_splitbar.update();
    this.app.appui.debug_splitbar.update();
    if (this.server_tab != null) {
      this.server_tab.close();
      this.server_tab = null;
    }
    return this.forced_stop = true;
  };

  return ServerBar;

})();

this.ServerWatcher = (function() {
  function ServerWatcher(app, server_bar) {
    this.app = app;
    this.server_bar = server_bar;
    this.project = this.app.project;
    this.watch();
    this.interval = setInterval(((function(_this) {
      return function() {
        return _this.watch();
      };
    })(this)), 1000);
  }

  ServerWatcher.prototype.watch = function() {
    var err;
    if ((this.socket != null) && this.socket.readyState <= 1) {
      if (this.socket.readyState === 1) {
        return this.sendCheck();
      }
    } else {
      if (this.socket != null) {
        try {
          this.socket.close();
        } catch (error1) {
          err = error1;
        }
        delete this.socket;
      }
      return this.getRelay((function(_this) {
        return function(address) {
          return _this.connect(address);
        };
      })(this));
    }
  };

  ServerWatcher.prototype.sendCheck = function() {
    var err;
    try {
      return this.socket.send(JSON.stringify({
        name: "mp_server_status",
        server_id: this.project.owner.nick + "/" + this.project.slug
      }));
    } catch (error1) {
      err = error1;
      return console.error(err);
    }
  };

  ServerWatcher.prototype.getRelay = function(callback) {
    if (this.relay != null) {
      return callback(this.relay);
    }
    return this.app.client.sendRequest({
      name: "get_relay_server"
    }, (function(_this) {
      return function(msg) {
        var address;
        if (msg.name === "error") {
          return _this.server_bar.setStatus("error", msg.error);
        } else {
          address = msg.address;
          if (address === "self") {
            address = location.origin.replace("http", "ws");
          }
          return callback(_this.relay = address);
        }
      };
    })(this));
  };

  ServerWatcher.prototype.stop = function() {
    return clearInterval(this.interval);
  };

  ServerWatcher.prototype.connect = function(address) {
    var err;
    try {
      this.socket = new WebSocket(address);
    } catch (error1) {
      err = error1;
      this.server_bar.setStatus("error", this.app.translator.get("Relay service unreachable"));
    }
    this.socket.onerror = (function(_this) {
      return function() {
        return _this.server_bar.setStatus("error", _this.app.translator.get("Relay service unreachable"));
      };
    })(this);
    this.socket.onmessage = (function(_this) {
      return function(msg) {
        console.info("received: " + msg.data);
        try {
          msg = JSON.parse(msg.data);
          if (msg.name === "mp_server_status") {
            if (msg.running) {
              return _this.server_bar.setStatus("running", _this.app.translator.get("Running"));
            } else {
              return _this.server_bar.setStatus("stopped", _this.app.translator.get("Server is not running"));
            }
          }
        } catch (error1) {
          err = error1;
          return console.error(err);
        }
      };
    })(this);
    return this.socket.onopen = (function(_this) {
      return function() {
        return _this.sendCheck();
      };
    })(this);
  };

  return ServerWatcher;

})();

this.FloatingRunWindow = (function() {
  function FloatingRunWindow(app) {
    var bounds, code, div, height, id, left, origin, parent, top, url, width;
    this.app = app;
    origin = "" + (location.origin.replace(".dev", ".io"));
    if (this.app.project.properties && this.app.project.properties.embedder_policy) {
      console.info("replacing origin to .dev");
      origin = origin.replace(".io", ".dev");
    }
    code = this.app.project["public"] ? "" : this.app.project.code + "/";
    url = origin + "/" + this.app.project.owner.nick + "/" + this.app.project.slug + "/" + code;
    bounds = document.querySelector("#device").getBoundingClientRect();
    if (FloatingRunWindow.offset == null) {
      FloatingRunWindow.offset = 0;
      FloatingRunWindow.id = 1;
    }
    width = bounds.width / 2;
    height = bounds.height / 2;
    left = FloatingRunWindow.offset;
    top = FloatingRunWindow.offset;
    if (FloatingRunWindow.id < 5) {
      id = FloatingRunWindow.id - 1;
      left = (id % 2) * bounds.width / 2;
      top = Math.floor(id / 2) * bounds.height / 2;
    }
    FloatingRunWindow.offset = (FloatingRunWindow.offset + 40) % 200;
    div = document.createElement("div");
    div.style = "top: " + top + "px; left: " + left + "px; width: " + width + "px; height: " + height + "px; display: block; z-index: 11;";
    div.classList.add("floating-window");
    div.classList.add("fw-run");
    div.style.position = "absolute";
    div.id = id = "fw-run-" + FloatingRunWindow.id++;
    div.innerHTML = "<div class=\"content\" style=\"padding: 1px ; top: 0px ; bottom: 0px ; left: 0 ; right: 0 ;\">\n  <iframe allow=\"autoplay " + origin + "; gamepad " + origin + "; midi " + origin + "\" src=\"" + url + "?debug\" style=\"width: 100% ; height: 100% ; border: none ;\" class=\"\"></iframe>\n</div>\n<div class=\"titlebar\" style=\"background: rgba(128,128,128,.25)\">\n  <div class=\"title\">Client " + (FloatingRunWindow.id - 1) + "</div>\n  <i class=\"minify fas fa-times-circle\" style=\"background:none;\"></i>\n</div>\n<div class=\"navigation\" style=\"background: none ; pointer-events: none ;\"><i class=\"resize fa fa-grip-horizontal\" style=\"pointer-events: auto ; color: rgba(255,255,255,.5) ; background: rgba(0,0,0,.25) ; border-radius: 40px ; right: -5px ; bottom: -5px ;\"></i></div>";
    parent = document.querySelector("#runtime .devicecontainer");
    parent.appendChild(div);
    div.querySelector(".titlebar").addEventListener("mouseup", (function(_this) {
      return function() {
        console.info("focusing window");
        return div.querySelector("iframe").contentWindow.focus();
      };
    })(this));
    new FloatingWindow(this.app, id, {
      floatingWindowClosed: (function(_this) {
        return function() {
          return parent.removeChild(div);
        };
      })(this)
    });
  }

  return FloatingRunWindow;

})();
