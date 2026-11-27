this.Music = (function() {
  function Music(audio, url) {
    this.audio = audio;
    this.url = url;
    this.tag = new Audio();
    this.tag.preload = "auto";
    this.tag.src = this.url;
    this.tag.addEventListener("error", (function(_this) {
      return function() {
        var ref;
        if (!_this.released && ((typeof Sound !== "undefined" && Sound !== null ? Sound.cannotPlay : void 0) != null) && (_this.tag.error != null) && ((ref = _this.tag.error.code) === 3 || ref === 4)) {
          return Sound.cannotPlay(_this.url);
        }
      };
    })(this));
    this.playing = false;
  }

  Music.prototype.route = function() {
    var err, source;
    if (this.routed || (this.audio.context == null) || (this.audio.context.createMediaElementSource == null)) {
      return;
    }
    try {
      source = this.audio.context.createMediaElementSource(this.tag);
      source.connect(this.audio.getOutput());
      return this.routed = true;
    } catch (error) {
      err = error;
      return console.error(err);
    }
  };

  Music.prototype.start = function() {
    var err, p;
    if (this.released) {
      this.released = false;
      this.tag.src = this.url;
    }
    this.tag.preload = "auto";
    try {
      p = this.tag.play();
      if ((p != null) && (p["catch"] != null)) {
        p["catch"]((function(_this) {
          return function(err) {
            if ((err != null) && err.name === "NotAllowedError" && _this.playing) {
              return _this.audio.addToWakeUpList(_this);
            }
          };
        })(this));
      }
    } catch (error) {
      err = error;
    }
  };

  Music.prototype.release = function() {
    if (this.released || this.playing || !this.tag.currentSrc) {
      return;
    }
    this.released = true;
    this.tag.pause();
    this.tag.removeAttribute("src");
    return this.tag.load();
  };

  Music.prototype.play = function(volume, loopit) {
    if (volume == null) {
      volume = 1;
    }
    if (loopit == null) {
      loopit = false;
    }
    if (this.audio.recording) {
      this.route();
    }
    this.playing = true;
    this.tag.loop = loopit ? true : false;
    this.tag.volume = volume;
    if (this.audio.isStarted()) {
      this.start();
    } else {
      this.audio.addToWakeUpList(this);
    }
    this.audio.addPlaying(this);
    return {
      play: (function(_this) {
        return function() {
          _this.playing = true;
          _this.audio.addPlaying(_this);
          if (_this.audio.isStarted()) {
            return _this.start();
          } else {
            return _this.audio.addToWakeUpList(_this);
          }
        };
      })(this),
      stop: (function(_this) {
        return function() {
          _this.playing = false;
          _this.tag.pause();
          return _this.audio.removePlaying(_this);
        };
      })(this),
      setVolume: (function(_this) {
        return function(volume) {
          return _this.tag.volume = Math.max(0, Math.min(1, volume));
        };
      })(this),
      getPosition: (function(_this) {
        return function() {
          return _this.tag.currentTime;
        };
      })(this),
      getDuration: (function(_this) {
        return function() {
          return _this.tag.duration;
        };
      })(this),
      setPosition: (function(_this) {
        return function(pos) {
          var err;
          pos = Math.max(0, Number(pos) || 0);
          if (isFinite(_this.tag.duration)) {
            pos = Math.min(_this.tag.duration, pos);
          }
          if (Math.abs(_this.tag.currentTime - pos) < 0.001) {
            return;
          }
          _this.tag.pause();
          try {
            _this.tag.currentTime = pos;
          } catch (error) {
            err = error;
          }
          if (_this.playing) {
            return _this.start();
          }
        };
      })(this)
    };
  };

  Music.prototype.wakeUp = function() {
    if (this.playing) {
      return this.start();
    }
  };

  Music.prototype.stop = function() {
    this.playing = false;
    return this.tag.pause();
  };

  return Music;

})();
