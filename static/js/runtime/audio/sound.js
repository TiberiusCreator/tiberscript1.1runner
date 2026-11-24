this.Sound = (function() {
  function Sound(audio, url1) {
    var request;
    this.audio = audio;
    this.url = url1;
    if (typeof MicroSound !== "undefined" && MicroSound !== null) {
      this["class"] = MicroSound;
    }
    if (this.url instanceof AudioBuffer) {
      this.buffer = this.url;
      this.ready = 1;
    } else {
      this.ready = 0;
      request = new XMLHttpRequest();
      request.open('GET', this.url, true);
      request.responseType = 'arraybuffer';
      request.onload = (function(_this) {
        return function() {
          return _this.audio.context.decodeAudioData(request.response, (function(buffer1) {
            _this.buffer = buffer1;
            return _this.ready = 1;
          }), function(err) {
            return Sound.cannotPlay(_this.url);
          });
        };
      })(this);
      request.send();
    }
  }

  Sound.prototype.play = function(volume, pitch, pan, loopit) {
    var gain, panner, playing, res, source;
    if (volume == null) {
      volume = 1;
    }
    if (pitch == null) {
      pitch = 1;
    }
    if (pan == null) {
      pan = 0;
    }
    if (loopit == null) {
      loopit = false;
    }
    if (this.buffer == null) {
      return;
    }
    if (this.audio.context.state !== "running" && !this.audio.activated && !loopit) {
      return Sound.SILENT;
    }
    source = this.audio.context.createBufferSource();
    source.playbackRate.value = pitch;
    source.buffer = this.buffer;
    if (loopit) {
      source.loop = true;
    }
    gain = this.audio.context.createGain();
    gain.gain.value = volume;
    if (false && (this.audio.context.createStereoPanner != null)) {
      panner = this.audio.context.createStereoPanner();
      panner.setPan = function(pan) {
        return panner.pan.value = pan;
      };
    } else {
      panner = this.audio.context.createPanner();
      panner.panningModel = "equalpower";
      panner.setPan = function(pan) {
        return panner.setPosition(pan, 0, 1 - Math.abs(pan));
      };
    }
    panner.setPan(pan);
    source.connect(gain);
    gain.connect(panner);
    panner.connect(this.audio.getOutput());
    source.start();
    playing = null;
    if (loopit) {
      playing = {
        stop: (function(_this) {
          return function() {
            return source.stop();
          };
        })(this)
      };
      this.audio.addPlaying(playing);
    }
    res = {
      stop: (function(_this) {
        return function() {
          source.stop();
          if (playing) {
            _this.audio.removePlaying(playing);
          }
          return 1;
        };
      })(this),
      setVolume: function(volume) {
        return gain.gain.value = Math.max(0, Math.min(1, volume));
      },
      setPitch: function(pitch) {
        return source.playbackRate.value = Math.max(.001, Math.min(1000, pitch));
      },
      setPan: function(pan) {
        return panner.setPan(Math.max(-1, Math.min(1, pan)));
      },
      getDuration: function() {
        return source.buffer.duration;
      },
      finished: false
    };
    source.onended = function() {
      return res.finished = true;
    };
    return res;
  };

  Sound.SILENT = {
    stop: function() {
      return 1;
    },
    setVolume: function() {},
    setPitch: function() {},
    setPan: function() {},
    getDuration: function() {
      return 0;
    },
    finished: true
  };

  Sound.createSoundClass = function(audiocore) {
    return window.MicroSound = (function() {
      _Class.classname = "Sound";

      function _Class(channels, length, sampleRate) {
        var buffer, ch1, ch2, snd;
        if (sampleRate == null) {
          sampleRate = 44100;
        }
        this["class"] = MicroSound;
        channels = channels === 1 ? 1 : 2;
        if (!(length > 1) || !(length < 44100 * 1000)) {
          length = 44100;
        }
        if (!(sampleRate >= 8000) || !(sampleRate <= 96000)) {
          sampleRate = 44100;
        }
        buffer = audiocore.context.createBuffer(channels, length, sampleRate);
        snd = new Sound(audiocore, buffer);
        this.channels = channels;
        this.length = length;
        this.sampleRate = sampleRate;
        ch1 = buffer.getChannelData(0);
        if (channels === 2) {
          ch2 = buffer.getChannelData(1);
        }
        this.play = function(volume, pitch, pan, loopit) {
          return snd.play(volume, pitch, pan, loopit);
        };
        this.write = function(channel, position, value) {
          if (channel === 0) {
            ch1 = buffer.getChannelData(0);
            return ch1[position] = value;
          } else if (channels === 2) {
            ch2 = buffer.getChannelData(1);
            return ch2[position] = value;
          }
        };
        this.read = function(channel, position) {
          if (channel === 0) {
            ch1 = buffer.getChannelData(0);
            return ch1[position];
          } else if (channels === 2) {
            ch2 = buffer.getChannelData(1);
            return ch2[position];
          } else {
            return 0;
          }
        };
      }

      return _Class;

    })();
  };

  Sound.cannotPlay = function(url) {
    var ext, hint, mime, name, readable;
    if (Sound.told == null) {
      Sound.told = {};
    }
    name = String(url).split("?")[0].split("/").pop();
    if (Sound.told[name]) {
      return;
    }
    Sound.told[name] = true;
    ext = (/\.(\w+)$/.exec(name) || [null, ""])[1].toLowerCase();
    mime = {
      ogg: "audio/ogg",
      wav: "audio/wav",
      mp3: "audio/mpeg",
      flac: "audio/flac",
      m4a: "audio/mp4",
      aac: "audio/aac",
      webm: "audio/webm"
    }[ext];
    readable = (mime != null) && (typeof Audio !== "undefined" && Audio !== null) && new Audio().canPlayType(mime) !== "";
    if (readable) {
      console.warn(name + " could not be loaded (the network, or a busy computer); run the game again to hear it.");
      return;
    }
    hint = ext === "ogg" ? " Ogg needs Safari 18.4 or later (macOS 15.4, iOS 18.4); a WAV, MP3 or FLAC plays everywhere." : "";
    return console.warn("This browser cannot play " + name + "." + hint);
  };

  return Sound;

})();
