this.Player = (function() {
  function Player(listener) {
    var code, i, len, name, ref, ref1, source;
    this.listener = listener;
    this.source_count = 0;
    this.sources = {};
    this.resources = resources;
    this.request_id = 1;
    this.pending_requests = {};
    if (resources.sources != null) {
      ref = resources.sources;
      for (i = 0, len = ref.length; i < len; i++) {
        source = ref[i];
        this.loadSource(source);
      }
    } else if ((window.ms_sources != null) && Object.keys(window.ms_sources).length > 0) {
      ref1 = window.ms_sources;
      for (name in ref1) {
        code = ref1[name];
        this.sources[name] = code;
      }
      this.start();
    } else {
      this.sources.main = window.ms_code != null ? window.ms_code : document.getElementById("code").innerText;
      this.start();
    }
  }

  Player.prototype.loadSource = function(source) {
    var req;
    req = new XMLHttpRequest();
    req.onreadystatechange = (function(_this) {
      return function(event) {
        var name;
        if (req.readyState === XMLHttpRequest.DONE) {
          if (req.status === 200) {
            name = source.file.split(".")[0];
            _this.sources[name] = req.responseText;
            _this.source_count++;
            if (_this.source_count >= resources.sources.length && (_this.runtime == null)) {
              return _this.start();
            }
          }
        }
      };
    })(this);
    req.open("GET", location.origin + location.pathname + ("ms/" + source.file + "?v=" + source.version));
    return req.send();
  };

  Player.prototype.loadTiberLibraries = function(next) {
    var done, finish;
    window.ms_tiber_libraries = {};
    done = false;
    finish = (function(_this) {
      return function() {
        if (done) {
          return;
        }
        done = true;
        return next();
      };
    })(this);
    fetch(location.origin + location.pathname + "tiber-libraries.json").then(function(r) {
      if (r.ok) {
        return r.json();
      } else {
        return [];
      }
    }).then((function(_this) {
      return function(list) {
        var i, len, lib, ref;
        ref = list || [];
        for (i = 0, len = ref.length; i < len; i++) {
          lib = ref[i];
          if ((lib != null) && typeof lib.source === "string") {
            window.ms_tiber_libraries[lib.name] = {
              source: lib.source,
              exports: lib.exports || [],
              project: lib.project
            };
          }
        }
        return finish();
      };
    })(this))["catch"]((function(_this) {
      return function() {
        return finish();
      };
    })(this));
    return setTimeout(finish, 3000);
  };

  Player.prototype.start = function() {
    var touchListener, touchStartListener, wrapper;
    if (typeof TiberLib !== "undefined" && (window.ms_tiber_libraries == null) && !window.exported_project) {
      return this.loadTiberLibraries((function(_this) {
        return function() {
          return _this.start();
        };
      })(this));
    }
    this.runtime = new Runtime((window.exported_project ? "" : location.origin + location.pathname), this.sources, resources, this);
    this.client = new PlayerClient(this);
    wrapper = document.getElementById("canvaswrapper");
    wrapper.appendChild(this.runtime.screen.canvas);
    window.addEventListener("resize", (function(_this) {
      return function() {
        return _this.resize();
      };
    })(this));
    this.resize();
    touchStartListener = (function(_this) {
      return function(event) {
        event.preventDefault();
        _this.runtime.screen.canvas.removeEventListener("touchstart", touchStartListener);
        return true;
      };
    })(this);
    touchListener = (function(_this) {
      return function(event) {
        if ((_this.runtime != null) && (_this.runtime.vm != null) && _this.runtime.vm.context.global.system.disable_autofullscreen) {
          return true;
        } else {
          _this.setFullScreen();
        }
        return true;
      };
    })(this);
    this.runtime.screen.canvas.addEventListener("touchstart", touchStartListener);
    this.runtime.screen.canvas.addEventListener("touchend", touchListener);
    this.runtime.start();
    window.addEventListener("message", (function(_this) {
      return function(msg) {
        return _this.messageReceived(msg);
      };
    })(this));
    return this.postMessage({
      name: "focus"
    });
  };

  Player.prototype.resize = function() {
    var base, file, ref, results, src;
    this.runtime.screen.resize();
    if (this.runtime.vm != null) {
      if ((this.runtime.vm.context.global.draw == null) && !(typeof (base = this.runtime.vm.runner).keepsDrawing === "function" ? base.keepsDrawing() : void 0)) {
        this.runtime.update_memory = {};
        ref = this.runtime.sources;
        results = [];
        for (file in ref) {
          src = ref[file];
          results.push(this.runtime.updateSource(file, src, false));
        }
        return results;
      } else if (this.runtime.stopped) {
        return this.runtime.drawCall();
      }
    }
  };

  Player.prototype.setFullScreen = function() {
    var ref;
    if ((document.documentElement.webkitRequestFullScreen != null) && !document.webkitIsFullScreen) {
      document.documentElement.webkitRequestFullScreen();
    } else if ((document.documentElement.requestFullScreen != null) && !document.fullScreen) {
      document.documentElement.requestFullScreen();
    } else if ((document.documentElement.mozRequestFullScreen != null) && !document.mozFullScreen) {
      document.documentElement.mozRequestFullScreen();
    }
    if ((window.screen != null) && (window.screen.orientation != null) && ((ref = window.ms_orientation) === "portrait" || ref === "landscape")) {
      return window.screen.orientation.lock(window.ms_orientation).then(null, function(error) {});
    }
  };

  Player.prototype.reportError = function(err) {
    return this.postMessage({
      name: "error",
      data: err
    });
  };

  Player.prototype.log = function(text) {
    return this.postMessage({
      name: "log",
      data: text
    });
  };

  Player.prototype.codePaused = function() {
    return this.postMessage({
      name: "code_paused"
    });
  };

  Player.prototype.exit = function() {
    return this.postMessage({
      name: "exit"
    });
  };

  Player.prototype.messageReceived = function(msg) {
    var base, code, data, err, file, info, recorder, ref, runner;
    data = msg.data;
    if (typeof data !== "string") {
      return;
    }
    try {
      data = JSON.parse(data);
      switch (data.name) {
        case "command":
          return this.runtime.runCommand(data.line, (function(_this) {
            return function(res) {
              if (!data.line.trim().startsWith("print")) {
                return _this.postMessage({
                  name: "output",
                  data: res,
                  id: data.id
                });
              }
            };
          })(this));
        case "pause":
          return this.runtime.stop();
        case "step_forward":
          return this.runtime.stepForward();
        case "resume":
          return this.runtime.resume();
        case "code_updated":
          code = data.code;
          file = data.file.split(".")[0];
          if (this.runtime.vm != null) {
            this.runtime.vm.clearWarnings();
          }
          return this.runtime.updateSource(file, code, true);
        case "sprite_updated":
          file = data.file;
          return this.runtime.updateSprite(file, 0, data.data, data.properties);
        case "map_updated":
          file = data.file;
          return this.runtime.updateMap(file, 0, data.data);
        case "toggle_dev_overlay":
          if (this.runtime.hasPerfMonitor()) {
            if ((base = this.runtime).dev == null) {
              base.dev = new DevOverlay(this.runtime);
            }
            return this.runtime.dev.toggle();
          }
          break;
        case "take_picture":
          this.runtime.screen.takePicture(((function(_this) {
            return function(pic) {
              return _this.postMessage({
                name: "picture_taken",
                data: pic
              });
            };
          })(this)), data.long_side);
          if (this.runtime.stopped && !data.long_side) {
            return this.runtime.drawCall();
          }
          break;
        case "start_recording":
          if (this.recorder != null) {
            this.recorder.stop();
          }
          this.recorder = new GameRecorder(this, data);
          info = this.recorder.start();
          return this.postMessage({
            name: "recording_started",
            data: info
          });
        case "stop_recording":
          if (this.recorder != null) {
            recorder = this.recorder;
            this.recorder = null;
            return recorder.stop();
          }
          break;
        case "time_machine":
          return this.runtime.time_machine.messageReceived(data);
        case "tiber":
          runner = (ref = this.runtime.vm) != null ? ref.runner : void 0;
          if ((runner != null ? runner.tiberMessage : void 0) != null) {
            return runner.tiberMessage(data, (function(_this) {
              return function(reply) {
                return _this.postMessage(reply);
              };
            })(this));
          }
          break;
        case "watch":
          return this.runtime.watch(data.list);
        case "stop_watching":
          return this.runtime.stopWatching();
        default:
          if (data.request_id != null) {
            if (this.pending_requests[data.request_id] != null) {
              this.pending_requests[data.request_id](data);
              return delete this.pending_requests[data.request_id];
            }
          }
      }
    } catch (error1) {
      err = error1;
      return console.error(err);
    }
  };

  Player.prototype.call = function(name, args) {
    if ((this.runtime != null) && (this.runtime.vm != null)) {
      return this.runtime.vm.call(name, args);
    }
  };

  Player.prototype.setGlobal = function(name, value) {
    if ((this.runtime != null) && (this.runtime.vm != null)) {
      return this.runtime.vm.context.global[name] = value;
    }
  };

  Player.prototype.exec = function(command, callback) {
    if (this.runtime != null) {
      return this.runtime.runCommand(command, callback);
    }
  };

  Player.prototype.postMessage = function(data) {
    var err;
    if (window !== window.parent) {
      window.parent.postMessage(JSON.stringify(data), "*");
    }
    if (this.listener != null) {
      try {
        return this.listener(data);
      } catch (error1) {
        err = error1;
        return console.error(err);
      }
    }
  };

  Player.prototype.postRequest = function(data, callback) {
    data.request_id = this.request_id;
    this.pending_requests[this.request_id++] = callback;
    return this.postMessage(data);
  };

  return Player;

})();

this.GameRecorder = (function() {
  GameRecorder.TYPES = ["video/mp4;codecs=avc1.640034,mp4a.40.2", "video/mp4;codecs=avc1.640028,mp4a.40.2", "video/mp4;codecs=avc1,mp4a.40.2", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/mp4", "video/webm"];

  function GameRecorder(player, options1) {
    this.player = player;
    this.options = options1;
    this.runtime = this.player.runtime;
    this.screen = this.runtime.screen;
  }

  GameRecorder.prototype.bestType = function(audio) {
    var i, len, ref, t, type;
    if (window.MediaRecorder == null) {
      return null;
    }
    ref = GameRecorder.TYPES;
    for (i = 0, len = ref.length; i < len; i++) {
      t = ref[i];
      type = audio ? t : t.replace(/,(mp4a\.40\.2|opus)/, "");
      if (MediaRecorder.isTypeSupported(type)) {
        return type;
      }
    }
    return null;
  };

  GameRecorder.prototype.start = function() {
    var audio, bits, canvas, err, i, last, len, manual, options, pixels, ref, size, step, t;
    this.fps = this.options.fps || 60;
    this.page = (window.PageCapture != null) && PageCapture.needed(this.screen.canvas);
    if (this.page) {
      size = PageCapture.sizeFor(this.options.long_side || 0);
      canvas = this.page_canvas = document.createElement("canvas");
      canvas.width = Math.max(2, size.w - size.w % 2);
      canvas.height = Math.max(2, size.h - size.h % 2);
      PageCapture.paint(canvas);
    } else {
      if (this.screen.setCapture != null) {
        this.screen.setCapture(this.options.long_side || 0, this.options.aspect);
      }
      if (this.runtime.stopped) {
        this.runtime.drawCall();
      }
      canvas = this.screen.canvas;
    }
    if ((canvas.captureStream == null) || (window.MediaRecorder == null)) {
      if (!this.page && (this.screen.setCapture != null)) {
        this.screen.setCapture(0, null);
      }
      return {
        error: "This browser cannot record video."
      };
    }
    this.stream = canvas.captureStream(0);
    this.track = this.stream.getVideoTracks()[0];
    manual = (this.track != null) && (this.track.requestFrame != null) && (this.page || (this.screen.afterDraw != null));
    if (!manual) {
      this.stream = canvas.captureStream(this.fps);
      this.track = this.stream.getVideoTracks()[0];
    }
    if (this.page) {
      last = 0;
      step = (function(_this) {
        return function(t) {
          if (_this.finished || (_this.page_loop == null)) {
            return;
          }
          if (t - last >= 1000 / _this.fps - 2) {
            last = t;
            PageCapture.paint(canvas);
            if (manual) {
              _this.track.requestFrame();
            }
          }
          return _this.page_loop = requestAnimationFrame(step);
        };
      })(this);
      this.page_loop = requestAnimationFrame(step);
    } else if (manual) {
      this.screen.frame_listener = (function(_this) {
        return function() {
          return _this.track.requestFrame();
        };
      })(this);
    }
    audio = null;
    if (this.options.audio !== false && (this.runtime.audio != null)) {
      audio = this.runtime.audio.startRecordingStream();
      if (audio != null) {
        ref = audio.getAudioTracks();
        for (i = 0, len = ref.length; i < len; i++) {
          t = ref[i];
          this.stream.addTrack(t);
        }
      }
    }
    this.type = this.bestType(audio != null);
    pixels = canvas.width * canvas.height;
    bits = this.options.bitrate || Math.round(Math.min(120e6, Math.max(12e6, pixels * this.fps * 0.19)));
    options = {
      videoBitsPerSecond: bits,
      audioBitsPerSecond: 320000
    };
    if (this.type != null) {
      options.mimeType = this.type;
    }
    try {
      this.media = new MediaRecorder(this.stream, options);
    } catch (error1) {
      err = error1;
      this.media = new MediaRecorder(this.stream);
    }
    this.chunks = [];
    this.media.ondataavailable = (function(_this) {
      return function(e) {
        if ((e.data != null) && e.data.size > 0) {
          return _this.chunks.push(e.data);
        }
      };
    })(this);
    this.media.onstop = (function(_this) {
      return function() {
        return _this.finish();
      };
    })(this);
    this.started = Date.now();
    this.media.start(1000);
    return {
      type: this.media.mimeType || this.type || "",
      width: canvas.width,
      height: canvas.height,
      fps: this.fps,
      bitrate: bits,
      audio: audio != null
    };
  };

  GameRecorder.prototype.stop = function() {
    this.screen.frame_listener = null;
    if (this.page_loop != null) {
      cancelAnimationFrame(this.page_loop);
      this.page_loop = null;
    }
    if ((this.media != null) && this.media.state !== "inactive") {
      return this.media.stop();
    } else {
      return this.finish();
    }
  };

  GameRecorder.prototype.finish = function() {
    var blob, canvas, height, i, len, message, ref, ref1, ref2, ref3, t, type, width;
    if (this.finished) {
      return;
    }
    this.finished = true;
    canvas = this.page_canvas || this.screen.canvas;
    width = canvas.width;
    height = canvas.height;
    if (this.page_loop != null) {
      cancelAnimationFrame(this.page_loop);
      this.page_loop = null;
    }
    if (((ref = this.runtime.audio) != null ? ref.stopRecordingStream : void 0) != null) {
      this.runtime.audio.stopRecordingStream();
    }
    if (this.screen.setCapture != null) {
      this.screen.setCapture(0, null);
    }
    if (this.runtime.stopped) {
      this.runtime.drawCall();
    }
    if (this.stream != null) {
      ref1 = this.stream.getVideoTracks();
      for (i = 0, len = ref1.length; i < len; i++) {
        t = ref1[i];
        t.stop();
      }
    }
    type = (((ref2 = this.media) != null ? ref2.mimeType : void 0) || this.type || "video/webm").split(";")[0];
    blob = new Blob(this.chunks || [], {
      type: type
    });
    message = {
      name: "recording_done",
      blob: blob,
      type: type,
      codec: ((ref3 = this.media) != null ? ref3.mimeType : void 0) || "",
      width: width,
      height: height,
      duration: (Date.now() - this.started) / 1000
    };
    if (window !== window.parent) {
      return window.parent.postMessage(message, "*");
    }
  };

  return GameRecorder;

})();

if ((navigator.serviceWorker != null) && !window.skip_service_worker) {
  navigator.serviceWorker.register('sw.js', {
    scope: location.pathname
  }).then(function(reg) {
    return console.log('Registration succeeded. Scope is' + reg.scope);
  })["catch"](function(error) {
    return console.log('Registration failed with' + error);
  });
}
