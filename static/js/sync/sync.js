this.Sync = (function() {
  function Sync(app) {
    this.app = app;
    this.select = document.getElementById("project-sync-source");
    this.project_sync_list = document.getElementById("project-sync-list");
    this.project_sync_proceed = document.getElementById("project-sync-proceed");
    this.project_sync_input = document.querySelector("#project-sync-proceed input");
    this.project_sync_button = document.querySelector("#project-sync-proceed .proceed");
    this.project_sync_button.addEventListener("click", (function(_this) {
      return function() {
        console.info(_this.checklist);
        return _this.app.client.sendRequest({
          name: "sync_project_files",
          ops: _this.checklist,
          source: _this.source.id,
          dest: _this.app.project.id
        }, function(msg) {
          console.info(msg);
          _this.app.project.load();
          return _this.diff();
        });
      };
    })(this));
    this.select.addEventListener("change", (function(_this) {
      return function(event) {
        var id, l, len, p, ref;
        id = _this.select.options[_this.select.selectedIndex].value * 1;
        ref = _this.app.projects;
        for (l = 0, len = ref.length; l < len; l++) {
          p = ref[l];
          if (p.id === id) {
            _this.source = p;
            _this.diff();
            _this.app.client.sendRequest({
              name: "set_project_property",
              project: _this.app.project.id,
              property: "sync_source",
              value: p.id
            });
            return;
          }
        }
        _this.app.client.sendRequest({
          name: "set_project_property",
          project: _this.app.project.id,
          property: "sync_source"
        });
        _this.project_sync_list.innerHTML = "";
        return _this.project_sync_proceed.style.display = "none";
      };
    })(this));
    this.project_sync_input.addEventListener("input", (function(_this) {
      return function(event) {
        if (_this.project_sync_input.value === "SYNC NOW") {
          return _this.project_sync_button.style.display = "inline-block";
        } else {
          return _this.project_sync_button.style.display = "none";
        }
      };
    })(this));
  }

  Sync.prototype.projectOpened = function() {
    return this.reset();
  };

  Sync.prototype.reset = function() {
    this.select.innerHTML = "";
    this.project_sync_list.innerHTML = "";
    this.project_sync_proceed.style.display = "none";
    this.project_sync_input.value = "";
    return this.project_sync_button.style.display = "none";
  };

  Sync.prototype.update = function() {
    var l, len, option, option_none, p, ref, results;
    this.select.innerHTML = "";
    if (this.app.projects != null) {
      option_none = document.createElement("option");
      option_none.value = -1;
      option_none.innerText = this.app.translator.get("No source project");
      option_none.name = "";
      option_none.selected = true;
      this.select.appendChild(option_none);
      ref = this.app.projects;
      results = [];
      for (l = 0, len = ref.length; l < len; l++) {
        p = ref[l];
        if (p.id !== this.app.project.id) {
          option = document.createElement("option");
          option.value = p.id;
          option.innerText = p.title + ("    - [" + p.slug + "]");
          option.name = p.slug;
          this.select.appendChild(option);
          if ((this.app.project != null) && this.app.project.properties.sync_source === p.id) {
            option_none.selected = false;
            option.selected = true;
            this.source = p;
            results.push(this.diff());
          } else {
            results.push(void 0);
          }
        } else {
          results.push(void 0);
        }
      }
      return results;
    }
  };

  Sync.prototype.diff = function() {
    var text;
    text = this.app.translator.get("The following changes will be made to your project %PROJECT%:").replace("%PROJECT%", this.app.project.title + "  - [" + this.app.project.slug + "]");
    this.project_sync_list.innerHTML = "<h3>" + text + "</h3>";
    this.source_view = new Sync.ProjectView(this.app, this.source.id);
    this.checklist = [];
    return this.source_view.load((function(_this) {
      return function() {
        _this.dest_view = new Sync.ProjectView(_this.app, _this.app.project.id);
        return _this.dest_view.load(function() {
          var f, file, hr_path, path, ref, ref1, s;
          ref = _this.source_view.files;
          for (path in ref) {
            file = ref[path];
            f = _this.dest_view.files[path];
            hr_path = path.replace(/-/g, "/");
            if (f == null) {
              _this.addSyncLine("create", _this.app.translator.get("File %FILE% will be created").replace("%FILE%", hr_path));
              _this.checklist.push({
                op: "sync",
                file: file
              });
            } else if (file.version > f.version) {
              _this.addSyncLine("upgrade", _this.app.translator.get("File %FILE% will be upgraded from version %V1% to version %V2%").replace("%FILE%", hr_path).replace("%V1%", f.version).replace("%V2%", file.version));
              _this.checklist.push({
                op: "sync",
                file: file
              });
            } else if (file.version < f.version) {
              _this.addSyncLine("downgrade", _this.app.translator.get("File %FILE% will be downgraded from version %V1% to version %V2%").replace("%FILE%", hr_path).replace("%V1%", f.version).replace("%V2%", file.version));
              _this.checklist.push({
                op: "sync",
                file: file
              });
            } else if (file.size !== f.size) {
              _this.addSyncLine("sync", _this.app.translator.get("File %FILE% will be changed").replace("%FILE%", hr_path));
              _this.checklist.push({
                op: "sync",
                file: file
              });
            }
          }
          ref1 = _this.dest_view.files;
          for (path in ref1) {
            file = ref1[path];
            s = _this.source_view.files[path];
            hr_path = path.replace(/-/g, "/");
            if (s == null) {
              _this.addSyncLine("delete", _this.app.translator.get("File %FILE% will be deleted").replace("%FILE%", hr_path));
              _this.checklist.push({
                op: "delete",
                file: file
              });
            }
          }
          if (_this.checklist.length === 0) {
            text = _this.app.translator.get("Your project is 100% in sync with %PROJECT%").replace("%PROJECT%", _this.source.title + "  - [" + _this.source.slug + "]");
            _this.project_sync_list.innerHTML = "<h3>" + text + "</h3>";
            return _this.project_sync_proceed.style.display = "none";
          } else {
            return _this.project_sync_proceed.style.display = "block";
          }
        });
      };
    })(this));
  };

  Sync.prototype.addSyncLine = function(type, text) {
    var div;
    div = document.createElement("div");
    div.classList.add(type);
    div.innerHTML = "<i class=\"fa\"></i> " + text;
    return this.project_sync_list.appendChild(div);
  };

  Sync.prototype.fetchList = function(folder) {
    return this.app.client.sendRequest({
      name: "list_project_files",
      project: this.app.project.id,
      folder: folder
    }, (function(_this) {
      return function(msg) {
        return _this[callback](msg.files);
      };
    })(this));
  };

  return Sync;

})();

this.Sync.ProjectView = (function() {
  function ProjectView(app, id1) {
    this.app = app;
    this.id = id1;
    this.files = {};
  }

  ProjectView.prototype.load = function(callback) {
    var funk, list;
    list = ["ms", "sprites", "maps", "sounds", "music", "assets", "doc"];
    funk = (function(_this) {
      return function() {
        var e;
        if (list.length > 0) {
          e = list.splice(0, 1)[0];
          return _this.fetch(e, funk);
        } else {
          return callback();
        }
      };
    })(this);
    return funk();
  };

  ProjectView.prototype.fetch = function(folder, next) {
    return this.app.client.sendRequest({
      name: "list_project_files",
      project: this.id,
      folder: folder
    }, (function(_this) {
      return function(msg) {
        var f, l, len, path, ref;
        ref = msg.files;
        for (l = 0, len = ref.length; l < len; l++) {
          f = ref[l];
          console.info(f);
          path = folder + "/" + f.file;
          _this.files[path] = f;
          f.path = path;
        }
        return next();
      };
    })(this));
  };

  return ProjectView;

})();

this.VersionControlUI = (function() {
  function VersionControlUI(app) {
    this.app = app;
    this.versions = [];
    this.settings = {
      auto: 0
    };
    this.status = null;
    this.selected = null;
    this.compare_data = null;
    this.last_auto_check = 0;
    this.root = document.getElementById("vc");
    this.now_box = document.getElementById("vc-now");
    this.timeline = document.getElementById("vc-timeline");
    this.detail = document.getElementById("vc-detail");
    this.show_auto = document.getElementById("vc-show-auto");
    this.header_button = document.getElementById("save-version-button");
    this.pop = document.getElementById("save-version-pop");
    this.pop_name = document.getElementById("svp-name");
    this.pop_note = document.getElementById("svp-note");
    this.pop_changes = document.getElementById("svp-changes");
    this.modal = document.getElementById("vc-modal");
    this.show_auto.addEventListener("change", (function(_this) {
      return function() {
        return _this.renderTimeline();
      };
    })(this));
    this.header_button.addEventListener("click", (function(_this) {
      return function(e) {
        e.stopPropagation();
        if (_this.pop.classList.contains("open")) {
          return _this.closePop();
        } else {
          return _this.openPop();
        }
      };
    })(this));
    document.getElementById("svp-cancel").addEventListener("click", (function(_this) {
      return function() {
        return _this.closePop();
      };
    })(this));
    document.getElementById("svp-save").addEventListener("click", (function(_this) {
      return function() {
        return _this.saveFromPop();
      };
    })(this));
    this.pop.addEventListener("click", (function(_this) {
      return function(e) {
        return e.stopPropagation();
      };
    })(this));
    this.pop_name.addEventListener("keydown", (function(_this) {
      return function(e) {
        if (e.key === "Enter") {
          e.preventDefault();
          return _this.saveFromPop();
        } else if (e.key === "Escape") {
          return _this.closePop();
        }
      };
    })(this));
    document.addEventListener("click", (function(_this) {
      return function() {
        return _this.closePop();
      };
    })(this));
    document.getElementById("vc-modal-cancel").addEventListener("click", (function(_this) {
      return function() {
        return _this.closeModal(false);
      };
    })(this));
    document.getElementById("vc-modal-ok").addEventListener("click", (function(_this) {
      return function() {
        return _this.closeModal(true);
      };
    })(this));
    this.modal.addEventListener("click", (function(_this) {
      return function(e) {
        if (e.target === _this.modal) {
          return _this.closeModal(false);
        }
      };
    })(this));
    document.addEventListener("keydown", (function(_this) {
      return function(e) {
        if (_this.app.project == null) {
          return;
        }
        if (document.getElementById("projectview").style.display === "none") {
          return;
        }
        if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === "S" || e.key === "s")) {
          e.preventDefault();
          e.stopPropagation();
          return _this.openPop();
        }
      };
    })(this), true);
    setInterval(((function(_this) {
      return function() {
        return _this.tick();
      };
    })(this)), 30000);
  }

  VersionControlUI.prototype.t = function(s) {
    return this.app.translator.get(s);
  };

  VersionControlUI.prototype.request = function(name, data, callback) {
    var project;
    if (this.app.project == null) {
      return;
    }
    data.name = name;
    data.project = this.app.project.id;
    project = this.app.project;
    return this.app.client.sendRequest(data, (function(_this) {
      return function(msg) {
        if (project !== _this.app.project) {
          return;
        }
        if (msg.name === "error") {
          _this.notify((_this.t("Version Control")) + ": " + msg.error);
          return;
        }
        if (callback != null) {
          return callback(msg);
        }
      };
    })(this));
  };

  VersionControlUI.prototype.notify = function(text) {
    return this.app.appui.showNotification(text);
  };

  VersionControlUI.prototype.flush = function(callback) {
    if (this.app.project != null) {
      return this.app.project.savePendingChanges(callback);
    } else {
      return callback();
    }
  };

  VersionControlUI.prototype.projectOpened = function() {
    this.versions = [];
    this.status = null;
    this.selected = null;
    this.compare_data = null;
    this.settings = {
      auto: 0
    };
    this.closePop();
    this.header_button.classList.remove("dirty");
    this.header_button.style.display = "inline-flex";
    this.placeHeaderButton();
    this.last_version_time = Date.now();
    return setTimeout(((function(_this) {
      return function() {
        return _this.load(function() {
          return _this.refreshStatus();
        });
      };
    })(this)), 1500);
  };

  VersionControlUI.prototype.placeHeaderButton = function() {
    var back, right;
    back = document.getElementById("backtoprojects");
    right = (back != null) && back.offsetWidth > 0 ? back.offsetWidth + 22 : 170;
    this.header_button.style.right = right + "px";
    return this.pop.style.right = right + "px";
  };

  VersionControlUI.prototype.update = function() {
    this.placeHeaderButton();
    this.load((function(_this) {
      return function() {
        return _this.refreshStatus();
      };
    })(this));
    return this.render();
  };

  VersionControlUI.prototype.load = function(callback) {
    return this.request("version_list", {}, (function(_this) {
      return function(msg) {
        _this.setListing(msg.data);
        if (callback != null) {
          return callback();
        }
      };
    })(this));
  };

  VersionControlUI.prototype.setListing = function(data) {
    if (data == null) {
      return;
    }
    this.versions = data.versions || [];
    this.settings = data.settings || {
      auto: 0
    };
    if (this.versions.length > 0) {
      this.last_version_time = Math.max(this.last_version_time || 0, this.versions[this.versions.length - 1].date);
    }
    return this.render();
  };

  VersionControlUI.prototype.refreshStatus = function(callback) {
    return this.flush((function(_this) {
      return function() {
        return _this.request("version_status", {}, function(msg) {
          _this.status = msg;
          _this.header_button.classList.toggle("dirty", !!msg.dirty && _this.versions.length > 0);
          _this.header_button.title = msg.dirty && _this.versions.length > 0 ? (_this.t("Changed since the last version")) + ": " + (_this.changeText(msg.changes)) + "  (Ctrl+Shift+S)" : _this.t("Save this project as a version (Ctrl+Shift+S)");
          _this.renderNow();
          _this.renderTimeline();
          if (callback != null) {
            return callback();
          }
        });
      };
    })(this));
  };

  VersionControlUI.prototype.tick = function() {
    var auto, due, ref, visible;
    if (this.app.project == null) {
      return;
    }
    if (document.hidden) {
      return;
    }
    visible = ((ref = document.getElementById("sync-section")) != null ? ref.style.display : void 0) === "block";
    auto = this.settings.auto || 0;
    due = auto > 0 && Date.now() - (this.last_version_time || 0) > auto * 60000;
    if (visible || due || Date.now() - this.last_auto_check > 120000) {
      this.last_auto_check = Date.now();
      return this.refreshStatus((function(_this) {
        return function() {
          if (due && (_this.status != null) && _this.status.dirty) {
            return _this.save("", _this.t("Saved automatically"), true);
          }
        };
      })(this));
    }
  };

  VersionControlUI.prototype.openPop = function() {
    if (this.app.project == null) {
      return;
    }
    this.placeHeaderButton();
    this.pop.classList.add("open");
    this.pop_name.value = "";
    this.pop_note.value = "";
    this.pop_name.placeholder = (this.t("Version")) + " " + (this.nextNumber()) + "  ·  " + (this.t("name it, e.g. Final boss works"));
    this.pop_changes.innerText = this.t("Looking at what changed...");
    setTimeout(((function(_this) {
      return function() {
        return _this.pop_name.focus();
      };
    })(this)), 30);
    return this.refreshStatus((function(_this) {
      return function() {
        if (_this.status != null) {
          return _this.pop_changes.innerText = _this.versions.length === 0 ? _this.t("This will be the first version of the project.") : _this.status.dirty ? (_this.t("Since the last version")) + ": " + (_this.changeText(_this.status.changes)) : (_this.t("Nothing changed since")) + " v" + _this.status.at + ". " + (_this.t("Saving anyway keeps a named copy."));
        }
      };
    })(this));
  };

  VersionControlUI.prototype.closePop = function() {
    return this.pop.classList.remove("open");
  };

  VersionControlUI.prototype.nextNumber = function() {
    var l, len, n, ref, v;
    n = 0;
    ref = this.versions;
    for (l = 0, len = ref.length; l < len; l++) {
      v = ref[l];
      n = Math.max(n, v.id);
    }
    return n + 1;
  };

  VersionControlUI.prototype.saveFromPop = function() {
    var name, note;
    name = this.pop_name.value.trim();
    note = this.pop_note.value.trim();
    this.closePop();
    return this.save(name, note, false, true);
  };

  VersionControlUI.prototype.save = function(name, note, auto, force) {
    if (force == null) {
      force = false;
    }
    return this.flush((function(_this) {
      return function() {
        return _this.request("version_save", {
          version_name: name,
          note: note,
          auto: auto,
          force: force && !auto
        }, function(msg) {
          _this.setListing(msg.data);
          if (msg.unchanged) {
            if (!auto) {
              _this.notify((_this.t("Nothing changed: the project is already")) + " v" + msg.version.id + " \"" + msg.version.name + "\"");
            }
          } else {
            _this.last_version_time = Date.now();
            if (!auto) {
              _this.notify((_this.t("Saved")) + " v" + msg.version.id + " \"" + msg.version.name + "\"");
              _this.selected = msg.version.id;
            }
          }
          return _this.refreshStatus(function() {
            if ((_this.selected != null) && !auto) {
              return _this.showCompare(_this.selected);
            }
          });
        });
      };
    })(this));
  };

  VersionControlUI.prototype.position = function() {
    var i, l, len, list, v;
    list = this.versions;
    if (list.length === 0) {
      return -1;
    }
    if ((this.status != null) && (this.status.at != null)) {
      for (i = l = 0, len = list.length; l < len; i = ++l) {
        v = list[i];
        if (v.id === this.status.at) {
          return i;
        }
      }
    }
    return list.length - 1;
  };

  VersionControlUI.prototype.goTo = function(v) {
    var body, here;
    here = (this.status != null) && (this.status.at != null) ? "v" + this.status.at : this.t("your current work");
    body = "<p>" + (this.t("The project will become")) + " <b>v" + v.id + " " + (this.escape(v.name)) + "</b> " + (this.t("from")) + " " + (this.ago(v.date)) + ".</p>\n<p class=\"vc-safe\"><i class=\"fas fa-shield-alt\"></i> " + (this.t("Nothing is lost")) + ": " + here + " " + (this.t("is kept as a version first, so you can come straight back.")) + "</p>";
    return this.ask((this.t("Go to")) + " v" + v.id + "?", body, this.t("Go to this version"), (function(_this) {
      return function() {
        return _this.restore(v, null);
      };
    })(this));
  };

  VersionControlUI.prototype.restore = function(v, files) {
    return this.flush((function(_this) {
      return function() {
        _this.app.stopStudioAudio();
        _this.busy(true);
        return _this.request("version_restore", {
          id: v.id,
          files: files
        }, function(msg) {
          var text, what;
          _this.busy(false);
          _this.setListing(msg.data);
          _this.afterRestore();
          what = (files != null) && files.length === 1 ? files[0] : "v" + v.id + " \"" + v.name + "\"";
          text = (_this.t("Brought back")) + " " + what + ": " + msg.written + " " + (_this.t("written")) + ", " + msg.deleted + " " + (_this.t("removed")) + ".";
          if (msg.backup != null) {
            text += " " + (_this.t("What you had is")) + " v" + msg.backup.id + ".";
          }
          _this.notify(text);
          return _this.refreshStatus(function() {
            if ((_this.selected != null) && _this.detail.dataset.mode === "compare") {
              return _this.showCompare(_this.selected);
            }
          });
        });
      };
    })(this));
  };

  VersionControlUI.prototype.afterRestore = function() {
    var chip, item, l, len, len1, list, o, project, ref, ref1, ref2, sfx, stamp;
    project = this.app.project;
    if (project == null) {
      return;
    }
    stamp = Date.now();
    ref = [project.sound_list || [], project.music_list || [], project.asset_list || []];
    for (l = 0, len = ref.length; l < len; l++) {
      list = ref[l];
      for (o = 0, len1 = list.length; o < len1; o++) {
        item = list[o];
        if (item.stopPreview != null) {
          item.stopPreview();
        }
        if (item.audio != null) {
          item.audio = null;
        }
        if ((item.thumbnail_url != null) && !item.uploading) {
          item.thumbnail_url = null;
        }
        item.cache_stamp = stamp;
      }
    }
    project.load();
    chip = (ref1 = this.app.music_editor) != null ? ref1.chip_editor : void 0;
    if ((chip != null) && (chip.openedName != null)) {
      chip.openSaved(chip.openedName);
    }
    sfx = (ref2 = this.app.sound_editor) != null ? ref2.chip_editor : void 0;
    if ((sfx != null) && (sfx.openedName != null)) {
      return sfx.openSaved(sfx.openedName);
    }
  };

  VersionControlUI.prototype.busy = function(on_) {
    return this.root.classList.toggle("busy", on_);
  };

  VersionControlUI.prototype.ask = function(title, html, ok_label, callback, danger) {
    var ok;
    if (danger == null) {
      danger = false;
    }
    document.getElementById("vc-modal-title").innerText = title;
    document.getElementById("vc-modal-body").innerHTML = html;
    ok = document.getElementById("vc-modal-ok");
    ok.innerText = ok_label;
    ok.classList.toggle("vc-danger", danger);
    this.modal_callback = callback;
    return this.modal.classList.add("open");
  };

  VersionControlUI.prototype.closeModal = function(ok) {
    var cb;
    this.modal.classList.remove("open");
    cb = this.modal_callback;
    this.modal_callback = null;
    if (ok && (cb != null)) {
      return cb();
    }
  };

  VersionControlUI.prototype.escape = function(s) {
    var div;
    div = document.createElement("div");
    div.innerText = s || "";
    return div.innerHTML;
  };

  VersionControlUI.prototype.ago = function(date) {
    var d;
    d = (Date.now() - date) / 1000;
    if (d < 45) {
      return this.t("just now");
    }
    if (d < 90) {
      return this.t("a minute ago");
    }
    if (d < 3600) {
      return (Math.round(d / 60)) + " " + (this.t("minutes ago"));
    }
    if (d < 5400) {
      return this.t("an hour ago");
    }
    if (d < 86400) {
      return (Math.round(d / 3600)) + " " + (this.t("hours ago"));
    }
    date = new Date(date);
    return date.toLocaleDateString(void 0, {
      month: "short",
      day: "numeric"
    }) + " " + date.toLocaleTimeString(void 0, {
      hour: "2-digit",
      minute: "2-digit"
    });
  };

  VersionControlUI.prototype.kindOf = function(path) {
    var folder;
    folder = path.split("/")[0];
    return {
      ms: ["code", "fa-code"],
      sprites: ["sprites", "fa-image"],
      maps: ["maps", "fa-map"],
      sounds: ["sounds", "fa-volume-up"],
      music: ["music", "fa-music"],
      assets: ["assets", "fa-cube"],
      doc: ["doc", "fa-book"]
    }[folder] || ["files", "fa-file"];
  };

  VersionControlUI.prototype.changeText = function(c) {
    var groups, k, l, len, len1, lines, list, n, o, p, parts, ref, ref1;
    if (c == null) {
      return this.t("no changes");
    }
    parts = [];
    groups = {};
    ref = [c.added, c.changed, c.removed];
    for (l = 0, len = ref.length; l < len; l++) {
      list = ref[l];
      ref1 = list || [];
      for (o = 0, len1 = ref1.length; o < len1; o++) {
        p = ref1[o];
        k = this.kindOf(p)[0];
        groups[k] = (groups[k] || 0) + 1;
      }
    }
    for (k in groups) {
      n = groups[k];
      parts.push(n + " " + k);
    }
    lines = c.plus || c.minus ? " (+" + c.plus + " −" + c.minus + " " + (this.t("lines")) + ")" : "";
    if (parts.length === 0) {
      return this.t("no changes");
    } else {
      return parts.join(", ") + lines;
    }
  };

  VersionControlUI.prototype.chips = function(c) {
    var cls, g, groups, html, icon, k, l, len, len1, list, o, p, ref, ref1, ref2, ref3, sign;
    if (c == null) {
      return "";
    }
    html = "";
    ref = [[c.added, "add", "+"], [c.changed, "chg", "~"], [c.removed, "del", "−"]];
    for (l = 0, len = ref.length; l < len; l++) {
      ref1 = ref[l], list = ref1[0], cls = ref1[1], sign = ref1[2];
      groups = {};
      ref2 = list || [];
      for (o = 0, len1 = ref2.length; o < len1; o++) {
        p = ref2[o];
        ref3 = this.kindOf(p), k = ref3[0], icon = ref3[1];
        if (groups[k] == null) {
          groups[k] = {
            n: 0,
            icon: icon
          };
        }
        groups[k].n++;
      }
      for (k in groups) {
        g = groups[k];
        html += "<span class=\"vc-chip " + cls + "\" title=\"" + sign + " " + k + "\"><i class=\"fas " + g.icon + "\"></i>" + sign + g.n + "</span>";
      }
    }
    if (c.plus || c.minus) {
      html += "<span class=\"vc-chip lines\"><b>+" + c.plus + "</b> <em>−" + c.minus + "</em></span>";
    }
    return html;
  };

  VersionControlUI.prototype.render = function() {
    this.renderNow();
    this.renderTimeline();
    return this.renderDetail();
  };

  VersionControlUI.prototype.renderNow = function() {
    var at, auto, idx, l, label, len, m, newer, older, options, ref, ref1, state;
    if (this.now_box == null) {
      return;
    }
    idx = this.position();
    at = (this.status != null) && (this.status.at != null) ? this.status.at : null;
    older = idx > 0 ? this.versions[idx - 1] : null;
    newer = idx >= 0 && idx < this.versions.length - 1 ? this.versions[idx + 1] : null;
    if ((at != null) && !this.status.dirty) {
      state = "<div class=\"vc-state clean\"><i class=\"fas fa-check-circle\"></i> " + (this.t("The project is")) + " <b>v" + at + "</b>. " + (this.t("Every change is saved in a version.")) + "</div>";
    } else if ((this.status != null) && this.versions.length > 0) {
      state = "<div class=\"vc-state dirty\"><i class=\"fas fa-pen\"></i> " + (this.t("Not saved as a version yet")) + ": " + (this.changeText(this.status.changes)) + "</div>";
    } else if (this.versions.length === 0) {
      state = "<div class=\"vc-state\"><i class=\"fas fa-seedling\"></i> " + (this.t("No versions yet. Save one, and it is always there to come back to.")) + "</div>";
    } else {
      state = "<div class=\"vc-state\"><i class=\"fas fa-spinner fa-spin\"></i> " + (this.t("Looking at the project...")) + "</div>";
    }
    auto = this.settings.auto || 0;
    options = "";
    ref = [[0, this.t("off")], [10, "10 min"], [30, "30 min"], [60, "1 h"]];
    for (l = 0, len = ref.length; l < len; l++) {
      ref1 = ref[l], m = ref1[0], label = ref1[1];
      options += "<option value=\"" + m + "\" " + (m === auto ? "selected" : "") + ">" + label + "</option>";
    }
    this.now_box.innerHTML = state + "\n<div class=\"vc-now-row\">\n  <div class=\"vc-btn vc-big\" id=\"vc-save-now\"><i class=\"fas fa-save\"></i> " + (this.t("Save version")) + "</div>\n  <div class=\"vc-btn vc-ghost " + (older != null ? "" : "disabled") + "\" id=\"vc-back\" title=\"" + (older != null ? "v" + older.id + " " + (this.escape(older.name)) : "") + "\"><i class=\"fas fa-step-backward\"></i> " + (this.t("Back")) + "</div>\n  <div class=\"vc-btn vc-ghost " + (newer != null ? "" : "disabled") + "\" id=\"vc-forward\" title=\"" + (newer != null ? "v" + newer.id + " " + (this.escape(newer.name)) : "") + "\">" + (this.t("Forward")) + " <i class=\"fas fa-step-forward\"></i></div>\n  <label class=\"vc-auto\">" + (this.t("Automatic versions")) + " <select class=\"select1\" id=\"vc-auto\">" + options + "</select></label>\n</div>";
    document.getElementById("vc-save-now").addEventListener("click", (function(_this) {
      return function(e) {
        e.stopPropagation();
        return _this.openPop();
      };
    })(this));
    if (older != null) {
      document.getElementById("vc-back").addEventListener("click", (function(_this) {
        return function() {
          return _this.goTo(older);
        };
      })(this));
    }
    if (newer != null) {
      document.getElementById("vc-forward").addEventListener("click", (function(_this) {
        return function() {
          return _this.goTo(newer);
        };
      })(this));
    }
    return document.getElementById("vc-auto").addEventListener("change", (function(_this) {
      return function(e) {
        return _this.request("version_update", {
          settings: {
            auto: parseInt(e.target.value)
          }
        }, function(msg) {
          return _this.setListing(msg.data);
        });
      };
    })(this));
  };

  VersionControlUI.prototype.renderTimeline = function() {
    var at, fn, l, len, list, shown, v;
    if (this.timeline == null) {
      return;
    }
    this.timeline.innerHTML = "";
    at = this.status != null ? this.status.at : null;
    list = this.versions.slice().reverse();
    shown = 0;
    fn = (function(_this) {
      return function(v) {
        var badge, div;
        div = document.createElement("div");
        div.className = "vc-item";
        if (v.auto) {
          div.classList.add("auto");
        }
        if (v.star) {
          div.classList.add("star");
        }
        if (v.id === at) {
          div.classList.add("at");
        }
        if (v.id === _this.selected) {
          div.classList.add("selected");
        }
        badge = v.kind === "backup" ? "<span class=\"vc-tag backup\" title=\"" + (_this.t("saved before the project changed version")) + "\"><i class=\"fas fa-shield-alt\"></i></span>" : v.auto ? "<span class=\"vc-tag auto\"><i class=\"fas fa-clock\"></i></span>" : "";
        div.innerHTML = "<div class=\"vc-rail\"><span class=\"vc-node\"></span></div>\n<div class=\"vc-card\">\n  <div class=\"vc-line1\">\n    <span class=\"vc-num\">v" + v.id + "</span>\n    <span class=\"vc-name\">" + (_this.escape(v.name)) + "</span>\n    " + badge + "\n    " + (v.star ? "<i class=\"fas fa-star vc-starred\"></i>" : "") + "\n    " + (v.id === at ? "<span class=\"vc-here\">" + (_this.t("you are here")) + "</span>" : "") + "\n  </div>\n  " + (v.note ? "<div class=\"vc-note\">" + (_this.escape(v.note)) + "</div>" : "") + "\n  <div class=\"vc-line2\"><span>" + (_this.ago(v.date)) + "</span><span>" + (_this.escape(v.author || "")) + "</span><span>" + v.count + " " + (_this.t("files")) + "</span></div>\n  <div class=\"vc-chips\">" + (_this.chips(v.changes)) + "</div>\n</div>";
        div.addEventListener("click", function() {
          _this.selected = v.id;
          _this.renderTimeline();
          return _this.showCompare(v.id);
        });
        return _this.timeline.appendChild(div);
      };
    })(this);
    for (l = 0, len = list.length; l < len; l++) {
      v = list[l];
      if (v.auto && !this.show_auto.checked && v.id !== at) {
        continue;
      }
      shown++;
      fn(v);
    }
    if (shown === 0) {
      return this.timeline.innerHTML = "<div class=\"vc-empty\"><i class=\"fas fa-code-branch\"></i><br/>" + (this.t("Your versions will appear here.")) + "</div>";
    }
  };

  VersionControlUI.prototype.selectedVersion = function() {
    var l, len, ref, v;
    ref = this.versions;
    for (l = 0, len = ref.length; l < len; l++) {
      v = ref[l];
      if (v.id === this.selected) {
        return v;
      }
    }
    return null;
  };

  VersionControlUI.prototype.renderDetail = function() {
    var v;
    v = this.selectedVersion();
    if (v == null) {
      this.detail.dataset.mode = "";
      return this.detail.innerHTML = "<div class=\"vc-hint\">\n  <p><i class=\"fas fa-mouse-pointer\"></i> " + (this.t("Pick a version to see what is different from now, file by file and line by line.")) + "</p>\n  <p><i class=\"fas fa-undo\"></i> " + (this.t("Go to any version, or bring back just one file from it.")) + "</p>\n  <p><i class=\"fas fa-keyboard\"></i> " + (this.t("Ctrl+Shift+S saves a version from anywhere in the project.")) + "</p>\n</div>";
    }
  };

  VersionControlUI.prototype.showCompare = function(id) {
    var l, len, ref, v, x;
    v = null;
    ref = this.versions;
    for (l = 0, len = ref.length; l < len; l++) {
      x = ref[l];
      if (x.id === id) {
        v = x;
      }
    }
    if (v == null) {
      return this.renderDetail();
    }
    this.detail.dataset.mode = "compare";
    this.detail.innerHTML = "<div class=\"vc-loading\"><i class=\"fas fa-spinner fa-spin\"></i></div>";
    return this.flush((function(_this) {
      return function() {
        return _this.request("version_compare", {
          id: id
        }, function(msg) {
          if (_this.selected !== id) {
            return;
          }
          _this.compare_data = msg;
          return _this.drawCompare(v, msg.files);
        });
      };
    })(this));
  };

  VersionControlUI.prototype.drawCompare = function(v, files) {
    var at, body, el, f, fn, head, i, icon, k, l, label, len, len1, len2, o, q, ref, ref1, ref2, ref3, ref4, results, rows;
    at = this.status != null ? this.status.at : null;
    head = "<div class=\"vc-dhead\">\n  <div>\n    <div class=\"vc-dtitle\"><span class=\"vc-num\">v" + v.id + "</span> " + (this.escape(v.name)) + "</div>\n    <div class=\"vc-dsub\">" + (this.ago(v.date)) + " · " + (this.escape(v.author || "")) + " · " + v.count + " " + (this.t("files")) + " · " + (this.app.appui.displayByteSize(v.size || 0)) + (((ref = v.meta) != null ? ref.language : void 0) ? " · " + this.escape(v.meta.language) : "") + "</div>\n    " + (v.note ? "<div class=\"vc-dnote\">" + (this.escape(v.note)) + "</div>" : "") + "\n  </div>\n  <div class=\"vc-dactions\">\n    " + (v.id !== at ? "<div class=\"vc-btn\" id=\"vc-go\"><i class=\"fas fa-history\"></i> " + (this.t("Go to this version")) + "</div>" : "<span class=\"vc-here big\">" + (this.t("you are here")) + "</span>") + "\n    <div class=\"vc-btn vc-ghost\" id=\"vc-rename\" title=\"" + (this.t("Rename or edit the note")) + "\"><i class=\"fas fa-pen\"></i></div>\n    <div class=\"vc-btn vc-ghost " + (v.star ? "on" : "") + "\" id=\"vc-star\" title=\"" + (this.t("Star: never removed automatically")) + "\"><i class=\"fas fa-star\"></i></div>\n    <div class=\"vc-btn vc-ghost\" id=\"vc-delete\" title=\"" + (this.t("Delete this version")) + "\"><i class=\"fas fa-trash\"></i></div>\n  </div>\n</div>";
    if (files.length === 0) {
      body = "<div class=\"vc-same\"><i class=\"fas fa-equals\"></i> " + (this.t("This version is exactly the project as it is now.")) + "</div>";
    } else {
      rows = "";
      for (i = l = 0, len = files.length; l < len; i = ++l) {
        f = files[i];
        ref1 = this.kindOf(f.path), k = ref1[0], icon = ref1[1];
        label = {
          changed: this.t("different"),
          only_in_version: this.t("only in this version"),
          only_now: this.t("only now")
        }[f.status];
        rows += "<div class=\"vc-file " + f.status + "\" data-i=\"" + i + "\">\n  <i class=\"fas " + icon + "\"></i>\n  <span class=\"vc-path\">" + (this.escape(f.path)) + "</span>\n  <span class=\"vc-fstatus\">" + label + "</span>\n  " + (f.text && f.status !== "only_now" ? "<span class=\"vc-link vc-diff\" data-i=\"" + i + "\">" + (this.t("see lines")) + "</span>" : "") + "\n  " + (f.status !== "only_now" ? "<span class=\"vc-link vc-one\" data-i=\"" + i + "\">" + (this.t("bring back")) + "</span>" : "") + "\n</div>\n<div class=\"vc-diffbox\" id=\"vc-diff-" + i + "\"></div>";
      }
      body = "<div class=\"vc-files-title\">" + files.length + " " + (this.t("files differ from now")) + "</div><div class=\"vc-files\">" + rows + "</div>";
    }
    this.detail.innerHTML = head + body;
    if ((ref2 = document.getElementById("vc-go")) != null) {
      ref2.addEventListener("click", (function(_this) {
        return function() {
          return _this.goTo(v);
        };
      })(this));
    }
    document.getElementById("vc-star").addEventListener("click", (function(_this) {
      return function() {
        return _this.request("version_update", {
          id: v.id,
          star: !v.star
        }, function(msg) {
          _this.setListing(msg.data);
          return _this.showCompare(v.id);
        });
      };
    })(this));
    document.getElementById("vc-rename").addEventListener("click", (function(_this) {
      return function() {
        return _this.ask((_this.t("Edit")) + " v" + v.id, "<input class=\"svp-name\" id=\"vc-edit-name\" maxlength=\"80\" value=\"" + (_this.escape(v.name).replace(/"/g, "&quot;")) + "\"/>\n<textarea class=\"svp-note\" id=\"vc-edit-note\" maxlength=\"2000\">" + (_this.escape(v.note)) + "</textarea>", _this.t("Save"), function() {
          return _this.request("version_update", {
            id: v.id,
            version_name: document.getElementById("vc-edit-name").value,
            note: document.getElementById("vc-edit-note").value
          }, function(msg) {
            _this.setListing(msg.data);
            return _this.showCompare(v.id);
          });
        });
      };
    })(this));
    document.getElementById("vc-delete").addEventListener("click", (function(_this) {
      return function() {
        return _this.ask((_this.t("Delete")) + " v" + v.id + "?", "<p>" + (_this.t("The version")) + " <b>" + (_this.escape(v.name)) + "</b> " + (_this.t("will be gone for good. The project itself does not change.")) + "</p>", _this.t("Delete"), (function() {
          return _this.request("version_delete", {
            id: v.id
          }, function(msg) {
            _this.selected = null;
            _this.setListing(msg.data);
            return _this.refreshStatus();
          });
        }), true);
      };
    })(this));
    ref3 = this.detail.querySelectorAll(".vc-diff");
    fn = (function(_this) {
      return function(el) {
        return el.addEventListener("click", function() {
          return _this.toggleDiff(v, files[parseInt(el.dataset.i)], parseInt(el.dataset.i));
        });
      };
    })(this);
    for (o = 0, len1 = ref3.length; o < len1; o++) {
      el = ref3[o];
      fn(el);
    }
    ref4 = this.detail.querySelectorAll(".vc-one");
    results = [];
    for (q = 0, len2 = ref4.length; q < len2; q++) {
      el = ref4[q];
      results.push((function(_this) {
        return function(el) {
          f = files[parseInt(el.dataset.i)];
          return el.addEventListener("click", function() {
            return _this.ask((_this.t("Bring back")) + " " + f.path + "?", "<p>" + (_this.t("Only this file becomes what it was in")) + " <b>v" + v.id + "</b>. " + (_this.t("Everything else stays as it is, and the project as it is now is kept as a version first.")) + "</p>", _this.t("Bring it back"), function() {
              return _this.restore(v, [f.path]);
            });
          });
        };
      })(this)(el));
    }
    return results;
  };

  VersionControlUI.prototype.toggleDiff = function(v, f, i) {
    var box;
    box = document.getElementById("vc-diff-" + i);
    if (box.classList.contains("open")) {
      box.classList.remove("open");
      return;
    }
    box.classList.add("open");
    box.innerHTML = "<div class=\"vc-loading\"><i class=\"fas fa-spinner fa-spin\"></i></div>";
    return this.request("version_read_file", {
      id: v.id,
      file: f.path
    }, (function(_this) {
      return function(old) {
        var showDiff;
        showDiff = function(now) {
          return box.innerHTML = VersionControlUI.diffHTML(old.content || "", now || "", "v" + v.id, _this.t("now"));
        };
        if (f.status === "only_in_version") {
          return showDiff("");
        } else {
          return _this.request("read_project_file", {
            file: f.path
          }, function(msg) {
            return showDiff(msg.content);
          });
        }
      };
    })(this));
  };

  VersionControlUI.diff = function(a, b) {
    var d, i, j, k, l, m, max, n, o, ops, q, r, ref, ref1, ref2, ref3, ref4, trace, v, x, y;
    n = a.length;
    m = b.length;
    max = n + m;
    v = {
      1: 0
    };
    trace = [];
    for (d = l = 0, ref = max; l <= ref; d = l += 1) {
      trace.push(Object.assign({}, v));
      for (k = o = ref1 = -d, ref2 = d; o <= ref2; k = o += 2) {
        if (k === -d || (k !== d && v[k - 1] < v[k + 1])) {
          x = v[k + 1];
        } else {
          x = v[k - 1] + 1;
        }
        y = x - k;
        while (x < n && y < m && a[x] === b[y]) {
          x++;
          y++;
        }
        v[k] = x;
        if (x >= n && y >= m) {
          return VersionControlUI.backtrack(trace, a, b, d);
        }
      }
      if (d > 1500) {
        break;
      }
    }
    ops = [];
    for (i = q = 0, ref3 = n; q < ref3; i = q += 1) {
      ops.push({
        t: "-",
        a: i
      });
    }
    for (j = r = 0, ref4 = m; r < ref4; j = r += 1) {
      ops.push({
        t: "+",
        b: j
      });
    }
    return ops;
  };

  VersionControlUI.backtrack = function(trace, a, b, dmax) {
    var d, k, l, ops, pk, px, py, ref, v, x, y;
    x = a.length;
    y = b.length;
    ops = [];
    for (d = l = ref = dmax; l >= 0; d = l += -1) {
      v = trace[d];
      k = x - y;
      if (k === -d || (k !== d && v[k - 1] < v[k + 1])) {
        pk = k + 1;
      } else {
        pk = k - 1;
      }
      px = v[pk];
      py = px - pk;
      while (x > px && y > py) {
        x--;
        y--;
        ops.push({
          t: " ",
          a: x,
          b: y
        });
      }
      if (d > 0) {
        if (x === px) {
          y--;
          ops.push({
            t: "+",
            b: y
          });
        } else {
          x--;
          ops.push({
            t: "-",
            a: x
          });
        }
      }
    }
    return ops.reverse();
  };

  VersionControlUI.diffHTML = function(oldText, newText, oldLabel, newLabel) {
    var a, b, esc, gap, html, i, j, keep, l, len, len1, o, op, ops, q, ref, ref1, shown;
    esc = function(s) {
      return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    };
    a = oldText.split("\n");
    b = newText.split("\n");
    ops = VersionControlUI.diff(a, b);
    keep = [];
    for (i = l = 0, len = ops.length; l < len; i = ++l) {
      op = ops[i];
      if (op.t !== " ") {
        for (j = o = ref = Math.max(0, i - 3), ref1 = Math.min(ops.length - 1, i + 3); o <= ref1; j = o += 1) {
          keep[j] = true;
        }
      }
    }
    html = "<div class=\"vc-diffhead\"><span class=\"old\">− " + oldLabel + "</span><span class=\"new\">+ " + newLabel + "</span></div><div class=\"vc-code\">";
    gap = false;
    shown = 0;
    for (i = q = 0, len1 = ops.length; q < len1; i = ++q) {
      op = ops[i];
      if (!keep[i]) {
        gap = true;
        continue;
      }
      if (gap && shown > 0) {
        html += "<div class=\"vc-gap\">⋯</div>";
      }
      gap = false;
      shown++;
      if (shown > 1500) {
        html += "<div class=\"vc-gap\">…</div>";
        break;
      }
      if (op.t === " ") {
        html += "<div class=\"l\"><span class=\"n\">" + (op.a + 1) + "</span><span class=\"n\">" + (op.b + 1) + "</span><span class=\"c\"> " + (esc(a[op.a])) + "</span></div>";
      } else if (op.t === "-") {
        html += "<div class=\"l del\"><span class=\"n\">" + (op.a + 1) + "</span><span class=\"n\"></span><span class=\"c\">−" + (esc(a[op.a])) + "</span></div>";
      } else {
        html += "<div class=\"l add\"><span class=\"n\"></span><span class=\"n\">" + (op.b + 1) + "</span><span class=\"c\">+" + (esc(b[op.b])) + "</span></div>";
      }
    }
    if (shown === 0) {
      html += "<div class=\"vc-gap\">" + "=" + "</div>";
    }
    return html + "</div>";
  };

  return VersionControlUI;

})();
