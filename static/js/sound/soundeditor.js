var extend = function(child, parent) { for (var key in parent) { if (hasProp.call(parent, key)) child[key] = parent[key]; } function ctor() { this.constructor = child; } ctor.prototype = parent.prototype; child.prototype = new ctor(); child.__super__ = parent.prototype; return child; },
  hasProp = {}.hasOwnProperty;

this.SoundEditor = (function(superClass) {
  extend(SoundEditor, superClass);

  function SoundEditor(app) {
    SoundEditor.__super__.constructor.call(this, app);
    this.folder = "sounds";
    this.item = "sound";
    this.list_change_event = "soundlist";
    this.get_item = "getSound";
    this.use_thumbnails = true;
    this.source_kind = "sfx";
    this.extensions = ["wav", "ogg", "flac"];
    this.update_list = "updateSoundList";
    this.player_host = "sample-editor-content";
    this.player_kind = "sound";
    this.init();
  }

  SoundEditor.prototype.SHOW_MUSIC_POWER_UP = false;

  SoundEditor.prototype.update = function() {
    SoundEditor.__super__.update.call(this);
    if (this.SHOW_MUSIC_POWER_UP) {
      return this.showMusicPowerUpAd();
    } else {
      return this.mountChiptuneEditor();
    }
  };

  SoundEditor.prototype.mountChiptuneEditor = function() {
    var child, container, err, i, len, ref;
    if (this.chip_editor != null) {
      return;
    }
    container = document.getElementById("sample-editor-content");
    if (container == null) {
      return;
    }
    if (window.ChipSFX == null) {
      return;
    }
    ref = Array.from(container.children);
    for (i = 0, len = ref.length; i < len; i++) {
      child = ref[i];
      child.remove();
    }
    container.classList.add("chip-host");
    try {
      return this.chip_editor = new ChipSFX(this.app, container);
    } catch (error) {
      err = error;
      console.error(err);
      return this.chip_editor = null;
    }
  };

  SoundEditor.prototype.showMusicPowerUpAd = function() {
    var f, img, img2;
    if (this.img_loaded) {
      return;
    }
    this.img_loaded = true;
    img = new Image();
    img.src = "/img/mpu/mpums1.jpg";
    document.getElementById("sample-editor-bg").appendChild(img);
    img.style = "position: absolute; width: 70%; bottom: 0; left:0; cursor: pointer";
    img2 = new Image();
    img2.src = "/img/mpu/mpums2.png";
    document.getElementById("sample-editor-content").appendChild(img2);
    img2.style = "position: absolute; height: 60%; bottom: 20px; right:20px; cursor: pointer";
    f = function() {
      return window.open("https://store.steampowered.com/app/2246370/Music_Power_Up/?utm_source=microstudio", "_blank");
    };
    img.addEventListener("click", f);
    return img2.addEventListener("click", f);
  };

  SoundEditor.prototype.openItem = function(name) {
    var ref, sound;
    SoundEditor.__super__.openItem.call(this, name);
    if ((this.chip_editor != null) && (window.ChipUI != null) && ChipUI.ChipSave.hasSource(this.app, "sfx", name)) {
      this.hideFilePlayer();
      this.chip_editor.openSaved(name);
      return;
    }
    if (!this.showFilePlayer(name)) {
      sound = this.app.project.getSound(name);
      if (sound != null) {
        sound.play();
      }
    }
    if (((ref = this.chip_editor) != null ? ref.closeOpened : void 0) != null) {
      return this.chip_editor.closeOpened(null, "uploaded", name);
    }
  };

  SoundEditor.prototype.createAsset = function(folder) {
    var anchor;
    anchor = document.querySelector("#" + this.item + "-asset-bar .create-asset-button");
    if ((this.chip_editor != null) && (window.ChipUI != null) && (anchor != null)) {
      return ChipUI.popupMenu(anchor, [
        {
          icon: "magic",
          label: "New sound in the studio",
          action: (function(_this) {
            return function() {
              _this.hideFilePlayer();
              return _this.chip_editor.newSound();
            };
          })(this)
        }, {
          icon: "upload",
          label: "Upload a sound file (wav, ogg, flac)",
          action: (function(_this) {
            return function() {
              return _this.uploadAsset(folder);
            };
          })(this)
        }
      ]);
    } else {
      return this.uploadAsset(folder);
    }
  };

  SoundEditor.prototype.projectOpened = function() {
    SoundEditor.__super__.projectOpened.call(this);
    if ((this.chip_editor != null) && (this.chip_editor.projectOpened != null)) {
      return this.chip_editor.projectOpened();
    }
  };

  SoundEditor.prototype.uploadAsset = function(folder) {
    var input;
    input = document.createElement("input");
    input.type = "file";
    input.accept = ".wav,.ogg,.flac";
    input.addEventListener("change", (function(_this) {
      return function(event) {
        var f, files, i, len;
        files = event.target.files;
        if (files.length >= 1) {
          for (i = 0, len = files.length; i < len; i++) {
            f = files[i];
            _this.fileDropped(f, folder);
          }
        }
      };
    })(this));
    return input.click();
  };

  SoundEditor.prototype.fileDropped = function(file, folder) {
    var reader;
    console.info("processing " + file.name);
    console.info("folder: " + folder);
    reader = new FileReader();
    reader.addEventListener("load", (function(_this) {
      return function() {
        var audioContext, file_size;
        file_size = reader.result.byteLength;
        console.info("file read, size = " + file_size);
        if (file_size > 30000000) {
          _this.app.appui.showNotification(_this.app.translator.get("Audio file is too heavy"));
          return;
        }
        audioContext = new AudioContext();
        return audioContext.decodeAudioData(reader.result, function(decoded) {
          var ext, name, r2, sound, thumbnailer;
          console.info(decoded);
          thumbnailer = new SoundThumbnailer(decoded, 96, 64);
          name = file.name.split(".")[0];
          ext = file.name.split(".")[1].toLowerCase();
          name = _this.findNewFilename(name, "getSound", folder);
          if (folder != null) {
            name = folder.getFullDashPath() + "-" + name;
          }
          if (window.ChipUI != null) {
            ChipUI.ChipSave.setAsideSource(_this.app, "sfx", name, "old");
          }
          if (folder != null) {
            folder.setOpen(true);
          }
          sound = _this.app.project.createSound(name, thumbnailer.canvas.toDataURL(), file_size, ext);
          sound.uploading = true;
          _this.setSelectedItem(name);
          r2 = new FileReader();
          r2.addEventListener("load", function() {
            var data;
            sound.local_url = r2.result;
            data = r2.result.split(",")[1];
            _this.app.project.addPendingChange(_this);
            return _this.app.client.sendRequest({
              name: "write_project_file",
              project: _this.app.project.id,
              file: "sounds/" + name + "." + ext,
              properties: {},
              content: data,
              thumbnail: thumbnailer.canvas.toDataURL().split(",")[1]
            }, function(msg) {
              console.info(msg);
              _this.app.project.removePendingChange(_this);
              sound.uploading = false;
              _this.app.project.updateSoundList();
              return _this.checkNameFieldActivation();
            });
          });
          return r2.readAsDataURL(file);
        });
      };
    })(this));
    return reader.readAsArrayBuffer(file);
  };

  return SoundEditor;

})(Manager);
