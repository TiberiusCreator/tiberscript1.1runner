var ALL_BUILTIN, BUILTIN_FILES, BUILTIN_LIBS, RECOMMENDED_LIBS,
  indexOf = [].indexOf || function(item) { for (var i = 0, l = this.length; i < l; i++) { if (i in this && this[i] === item) return i; } return -1; },
  slice = [].slice;

BUILTIN_LIBS = [["vec2", "Vec2", "fa-arrows-alt", "Two dimensional vectors: adding, length, distance, angles and turning."], ["tween", "Tween", "fa-wave-square", "A value that glides to a target over some frames, with eight easings."], ["timers", "Timers", "fa-stopwatch", "Something done after some frames, or every some frames."], ["collide", "Collide", "fa-object-ungroup", "Overlaps of boxes, circles and points, and how far to push a box out."], ["rng", "Rng", "fa-dice", "Random numbers from a seed, the same in every language, and smooth noise."], ["statemachine", "StateMachine", "fa-project-diagram", "One state at a time (title, play, pause) and how long it has lasted."], ["particles", "Particles", "fa-certificate", "Bursts of small dots that fly, fall and fade."], ["camera", "Camera2D", "fa-video", "A camera that follows, eases, shakes and turns world places into screen ones."], ["gui", "Gui", "fa-mouse-pointer", "Buttons for the mouse and fingers, panels and bars."], ["savedata", "SaveData", "fa-save", "Values kept from one play to the next, each with a default."], ["perfmon", "PerfMonitor", "fa-tachometer-alt", "The performance monitor: the frame rate the screen really shows, its refresh, the 1% low and the frames dropped, on a key the game chooses."]];

RECOMMENDED_LIBS = [["settings", "Settings", "fa-sliders-h", "The settings screen and pause of a TiberScript 1.2 game: pictures, sound, a new key for each action, how a controller feels, and a Controller Check. It opens on the key the game chooses.", ["tiberscript"]]];

ALL_BUILTIN = BUILTIN_LIBS.concat(RECOMMENDED_LIBS);

BUILTIN_FILES = {
  microscript_v2: "microscript.ms",
  javascript: "javascript.js",
  typescript: "typescript.ts",
  lua: "lua.lua",
  python: "python.py",
  tiberscript: "tiberscript.tbs",
  tiberscript_v11: "tiberscript11.tbs",
  html: "html.js",
  gdscript: "gdscript.gd",
  zig: "zig.zig",
  rust: "rust.rs",
  csharp: "csharp.cs",
  java: "java.java",
  assemblyscript: "assemblyscript.ts"
};

this.LibManager = (function() {
  function LibManager(app) {
    this.app = app;
    this.known_libs = {};
  }

  LibManager.prototype.builtinFile = function(name) {
    var ref;
    return BUILTIN_FILES[(ref = this.app.project) != null ? ref.language : void 0];
  };

  LibManager.prototype.builtinFor = function(lib) {
    var langs, ref, ref1;
    langs = lib[4];
    return (langs == null) || (ref = (ref1 = this.app.project) != null ? ref1.language : void 0, indexOf.call(langs, ref) >= 0);
  };

  LibManager.prototype.hasSource = function(name) {
    var f, i, len, ref, ref1;
    ref1 = ((ref = this.app.project) != null ? ref.source_list : void 0) || [];
    for (i = 0, len = ref1.length; i < len; i++) {
      f = ref1[i];
      if (f.name === name) {
        return true;
      }
    }
    return false;
  };

  LibManager.prototype.createBuiltinBox = function(lib) {
    var desc, div, icon, name, title;
    name = lib[0], title = lib[1], icon = lib[2], desc = lib[3];
    div = document.createElement("div");
    div.classList.add("lib-box", "builtin");
    div.dataset.builtin = name;
    div.innerHTML = "<i class=\"fa " + icon + " icon builtin-icon\"></i>\n<div class=\"description md dark\">\n  <h4>" + title + "</h4>\n  <p>" + (this.app.translator.get(desc)) + "</p>\n  <div class=\"docbutton\"><i class=\"fa fa-book-open\"></i> " + (this.app.translator.get("Documentation")) + "</div>\n  <i class=\"fa fa-check check\"></i>\n</div>";
    div.addEventListener("click", (function(_this) {
      return function() {
        return _this.toggleBuiltin(name, title);
      };
    })(this));
    div.querySelector(".docbutton").addEventListener("click", (function(_this) {
      return function(event) {
        event.stopPropagation();
        _this.app.documentation.setSection("builtin-libs", (function() {}), location.origin + "/libs/doc.md");
        return _this.app.appui.setMainSection("help", true);
      };
    })(this));
    return div;
  };

  LibManager.prototype.toggleBuiltin = function(name, title) {
    var file, source;
    file = "lib-builtin-" + name;
    if (this.hasSource(file)) {
      ConfirmDialog.confirm(this.app.translator.get("Remove the library %LIB% from this project? Its file is deleted.").replace("%LIB%", title), this.app.translator.get("Remove"), this.app.translator.get("Cancel"), (function(_this) {
        return function() {
          return _this.app.client.sendRequest({
            name: "delete_project_file",
            project: _this.app.project.id,
            file: "ms/" + file + ".ms"
          }, function(msg) {
            _this.app.project.updateSourceList();
            return setTimeout((function() {
              return _this.updateLibSelection();
            }), 300);
          });
        };
      })(this));
    } else {
      source = this.builtinFile();
      if (source == null) {
        return;
      }
      fetch(location.origin + "/libs/" + name + "/" + source).then(function(r) {
        if (r.ok) {
          return r.text();
        } else {
          throw new Error(r.status);
        }
      }).then((function(_this) {
        return function(content) {
          return _this.app.client.sendRequest({
            name: "write_project_file",
            project: _this.app.project.id,
            file: "ms/" + file + ".ms",
            content: content
          }, function(msg) {
            _this.app.project.updateSourceList();
            return setTimeout((function() {
              return _this.updateLibSelection();
            }), 300);
          });
        };
      })(this));
    }
  };

  LibManager.prototype.projectOpened = function() {};

  LibManager.prototype.tabOpened = function() {
    this.active_libs = {};
    return this.updateLibSelection();
  };

  LibManager.prototype.createLibBox = function(project, own) {
    var desc, div, e, i, id, len, list, nick, path, user;
    if (own == null) {
      own = false;
    }
    console.info(project);
    nick = typeof project.owner === "string" ? project.owner : project.owner.nick;
    id = project.id;
    path = "/" + nick + "/" + project.slug;
    if (project.code != null) {
      path += "/" + project.code;
    }
    this.known_libs[id] = {
      nick: nick,
      slug: project.slug,
      title: project.title,
      code: project.code,
      url: "" + location.origin + path + "/",
      language: project.language
    };
    div = document.createElement("div");
    div.classList.add("lib-box");
    div.dataset.id = id;
    desc = project.description;
    if (desc.length > 300) {
      desc = desc.substring(0, 300) + " (...)";
    }
    div.innerHTML = "<img class=\"pixelated icon\" src=\"" + location.origin + path + "/sprites/icon.png\"/>\n<div class=\"description md dark\">\n  <div class=\"plugin-author\"></div>\n  <h4>" + project.title + "</h4>\n  <p>" + (DOMPurify.sanitize(marked(desc))) + "</p>\n  <div class=\"docbutton\"><i class=\"fa fa-book-open\"></i> " + (this.app.translator.get("Documentation")) + "</div>\n" + (project.code == null ? "<a class=\"docbutton\" href=\"" + location.origin + "/i/" + nick + "/" + project.slug + "/\" target=\"_blank\"><i class=\"fa fa-eye\"></i> " + (this.app.translator.get("Library Details")) + "</a>" : "") + "\n  <i class=\"fa fa-check check\"></i>\n</div>";
    list = div.getElementsByTagName("a");
    for (i = 0, len = list.length; i < len; i++) {
      e = list[i];
      e.target = "_blank";
      e.addEventListener("click", (function(_this) {
        return function(event) {
          return event.stopPropagation();
        };
      })(this));
    }
    if (own) {
      div.querySelector(".plugin-author").style.display = "none";
    } else {
      if (project.owner_info) {
        user = this.app.appui.createUserTag(nick, project.owner_info.tier, project.owner_info.profile_image, 20);
      } else if (project.owner.nick === this.app.user.nick) {
        user = this.app.appui.createUserTag(this.app.user.nick, this.app.user.flags.tier || "", this.app.user.flags.profile_image, 20);
      } else {
        user = this.app.appui.createUserTag(project.owner.nick, "", false, 20);
      }
      div.querySelector(".plugin-author").appendChild(user);
    }
    div.id = "lib-box-" + id;
    div.addEventListener("click", (function(_this) {
      return function() {
        if (div.querySelector("input") !== document.activeElement) {
          return _this.toggleLib(id);
        }
      };
    })(this));
    div.querySelector(".docbutton").addEventListener("click", (function(_this) {
      return function(event) {
        event.stopPropagation();
        return _this.openDoc(id);
      };
    })(this));
    return div;
  };

  LibManager.prototype.toggleLib = function(id) {
    if (this.isLibActive(id)) {
      return this.setLibActive(id, false);
    } else {
      return this.setLibActive(id, true);
    }
  };

  LibManager.prototype.resetLibs = function() {
    return this.libs_fetched = false;
  };

  LibManager.prototype.fetchAvailableLibs = function(callback) {
    var box, builtin_list, i, j, k, len, len1, len2, lib, p, recommended_list, ref, your_libs, your_list;
    if (this.libs_fetched) {
      return callback();
    }
    this.libs_fetched = true;
    builtin_list = document.querySelector("#builtin-libs .lib-list");
    builtin_list.innerHTML = "";
    for (i = 0, len = BUILTIN_LIBS.length; i < len; i++) {
      lib = BUILTIN_LIBS[i];
      builtin_list.appendChild(this.createBuiltinBox(lib));
    }
    recommended_list = document.querySelector("#recommended-libs .lib-list");
    recommended_list.innerHTML = "";
    for (j = 0, len1 = RECOMMENDED_LIBS.length; j < len1; j++) {
      lib = RECOMMENDED_LIBS[j];
      recommended_list.appendChild(this.createBuiltinBox(lib));
    }
    your_libs = document.querySelector("#your-libs");
    your_list = document.querySelector("#your-libs .lib-list");
    your_list.innerHTML = "";
    ref = this.app.projects;
    for (k = 0, len2 = ref.length; k < len2; k++) {
      p = ref[k];
      if (p.type === "library") {
        box = this.createLibBox(p, true);
        your_list.appendChild(box);
      }
    }
    if (your_list.childNodes.length === 0) {
      your_libs.style.display = "none";
    } else {
      your_libs.style.display = "block";
    }
    return this.app.client.sendRequest({
      name: "get_public_libraries"
    }, (function(_this) {
      return function(msg) {
        var len3, m, public_libs, public_list, ref1;
        console.info(msg.list);
        public_libs = document.querySelector("#public-libs");
        public_list = document.querySelector("#public-libs .lib-list");
        ref1 = msg.list;
        for (m = 0, len3 = ref1.length; m < len3; m++) {
          p = ref1[m];
          if (_this.known_libs[p.id] == null) {
            box = _this.createLibBox(p);
            public_list.appendChild(box);
          }
        }
        if (public_list.childNodes.length === 0) {
          public_libs.style.display = "none";
        } else {
          public_libs.style.display = "block";
        }
        return callback();
      };
    })(this));
  };

  LibManager.prototype.tiberLibrariesChanged = function() {
    var ref;
    if (((ref = this.app.project) != null ? ref.language : void 0) === "tiberscript") {
      return this.showTiberLibraries();
    }
  };

  LibManager.prototype.showTiberLibraries = function() {
    var ref, section;
    section = document.getElementById("tiber-libs");
    if (section == null) {
      return;
    }
    if (((ref = this.app.project) != null ? ref.language : void 0) !== "tiberscript") {
      section.style.display = "none";
      return;
    }
    this.app.client.sendRequest({
      name: "list_tiber_libraries"
    }, (function(_this) {
      return function(msg) {
        var i, len, lib, libs, list, results;
        list = section.querySelector(".lib-list");
        list.innerHTML = "";
        libs = msg.libraries || [];
        section.style.display = "block";
        if (libs.length === 0) {
          list.innerHTML = "<p class='builtin-libs-info'>" + (_this.app.translator.get("None yet: write Tiber.create(\"name\") at the top of a file of a project, run the game, and that file is kept.")) + "</p>";
          return;
        }
        results = [];
        for (i = 0, len = libs.length; i < len; i++) {
          lib = libs[i];
          results.push((function(lib) {
            var div, exports;
            div = document.createElement("div");
            div.classList.add("lib-box", "builtin");
            exports = lib.exports.length > 0 ? lib.exports.join(", ") : _this.app.translator.get("nothing exported yet");
            div.innerHTML = "<i class=\"fa fa-cubes icon builtin-icon\"></i>\n<div class=\"description md dark\">\n  <h4>Tiber." + lib.name + "</h4>\n  <p>" + exports + "</p>\n  <p class=\"builtin-libs-info\">" + (_this.app.translator.get("from")) + " " + (lib.project || "?") + " / " + (lib.file || "main") + ", " + (_this.app.translator.get("version")) + " " + lib.version + "</p>\n  <div class=\"docbutton\"><i class=\"fa fa-trash\"></i> " + (_this.app.translator.get("Forget")) + "</div>\n</div>";
            div.addEventListener("click", function() {
              var ref1;
              if ((ref1 = navigator.clipboard) != null) {
                ref1.writeText("Tiber." + lib.name + ".");
              }
              div.querySelector("h4").innerText = "Tiber." + lib.name + "  (" + (_this.app.translator.get("copied")) + ")";
              return setTimeout((function() {
                return div.querySelector("h4").innerText = "Tiber." + lib.name;
              }), 1500);
            });
            div.querySelector(".docbutton").addEventListener("click", function(event) {
              event.stopPropagation();
              return ConfirmDialog.confirm(_this.app.translator.get("Forget the Tiber library %LIB% on this computer? Its file stays in its own project.").replace("%LIB%", lib.name), _this.app.translator.get("Forget"), _this.app.translator.get("Cancel"), function() {
                return _this.app.client.sendRequest({
                  name: "delete_tiber_library",
                  library: lib.name
                }, function() {
                  return _this.showTiberLibraries();
                });
              });
            });
            return list.appendChild(div);
          })(lib));
        }
        return results;
      };
    })(this));
  };

  LibManager.prototype.updateLibSelection = function() {
    this.showTiberLibraries();
    return this.fetchAvailableLibs((function(_this) {
      return function() {
        var boxes, e, i, id, j, k, key, l, len, len1, len2, lib, libs, list, recommended, ref, ref1, ref2, section, shown, value;
        shown = _this.builtinFile() != null;
        document.querySelector("#builtin-libs").style.display = shown ? "block" : "none";
        recommended = shown && RECOMMENDED_LIBS.some(function(l) {
          return _this.builtinFor(l);
        });
        document.querySelector("#recommended-libs").style.display = recommended ? "block" : "none";
        ref = document.querySelectorAll(".lib-box.builtin");
        for (i = 0, len = ref.length; i < len; i++) {
          e = ref[i];
          lib = ((function() {
            var j, len1, results;
            results = [];
            for (j = 0, len1 = ALL_BUILTIN.length; j < len1; j++) {
              l = ALL_BUILTIN[j];
              if (l[0] === e.dataset.builtin) {
                results.push(l);
              }
            }
            return results;
          })())[0];
          e.style.display = (lib == null) || _this.builtinFor(lib) ? "" : "none";
          if (_this.hasSource("lib-builtin-" + e.dataset.builtin)) {
            e.classList.add("selected");
          } else {
            e.classList.remove("selected");
          }
        }
        list = document.querySelectorAll(".lib-box:not(.builtin)");
        libs = _this.app.project.libraries || {};
        for (j = 0, len1 = list.length; j < len1; j++) {
          e = list[j];
          if (libs[e.dataset.id]) {
            e.classList.add("selected");
          } else {
            e.classList.remove("selected");
          }
          lib = _this.known_libs[e.dataset.id];
          if ((lib != null) && lib.language.split("_")[0] === _this.app.project.language.split("_")[0]) {
            e.style.display = "block";
          } else {
            e.style.display = "none";
          }
        }
        ref1 = ["your-libs", "public-libs"];
        for (k = 0, len2 = ref1.length; k < len2; k++) {
          id = ref1[k];
          section = document.getElementById(id);
          boxes = section.querySelectorAll(".lib-box");
          section.style.display = slice.call(boxes).some(function(b) {
            return b.style.display !== "none";
          }) ? "block" : "none";
        }
        for (key in libs) {
          value = libs[key];
          if (!_this.active_libs[key]) {
            _this.active_libs[key] = value;
            _this.createLibUI(key);
          }
        }
        ref2 = _this.active_libs;
        for (key in ref2) {
          value = ref2[key];
          if (!libs[key]) {
            delete _this.active_libs[key];
            _this.app.documentation.removeLib(key);
          }
        }
      };
    })(this));
  };

  LibManager.prototype.isLibActive = function(id) {
    var libs, p;
    p = this.app.project;
    if (!p) {
      return false;
    }
    libs = p.libraries || {};
    return libs[id] != null;
  };

  LibManager.prototype.setLibActive = function(id, active) {
    var p;
    p = this.app.project;
    if (p.libraries == null) {
      p.libraries = {};
    }
    if (active) {
      p.libraries[id] = {
        active: true
      };
    } else {
      delete p.libraries[id];
    }
    this.updateLibSelection();
    if (active) {
      this.install(id);
    } else {
      this.remove(id);
    }
    return this.app.client.sendRequest({
      name: "set_project_option",
      project: this.app.project.id,
      option: "libraries",
      value: p.libraries
    }, (function(_this) {
      return function(msg) {};
    })(this));
  };

  LibManager.prototype.createLibUI = function(id) {
    var data, doc_url, path;
    data = this.known_libs[id];
    if (data == null) {
      return;
    }
    if (data.code != null) {
      path = data.nick + "/" + data.slug + "/" + data.code;
    } else {
      path = data.nick + "/" + data.slug;
    }
    doc_url = location.origin + "/" + path + "/doc/doc.md";
    return this.app.documentation.addLib(id, data.title, doc_url);
  };

  LibManager.prototype.openDoc = function(id) {
    var data, doc_url, path;
    this.createLibUI(id);
    data = this.known_libs[id];
    if (data == null) {
      return;
    }
    if (data.code != null) {
      path = data.nick + "/" + data.slug + "/" + data.code;
    } else {
      path = data.nick + "/" + data.slug;
    }
    doc_url = location.origin + "/" + path + "/doc/doc.md";
    this.app.documentation.setSection(id, ((function(_this) {
      return function() {};
    })(this)), doc_url);
    return this.app.appui.setMainSection("help", true);
  };

  LibManager.prototype.projectClosed = function() {
    this.app.documentation.removeAllLibs();
  };

  LibManager.prototype.install = function(id) {
    var lib;
    lib = this.known_libs[id];
    if (lib != null) {
      return this.app.client.sendRequest({
        name: "list_project_files",
        project: id,
        folder: "ms"
      }, (function(_this) {
        return function(msg) {
          var f, files, i, j, k, len, len1, len2, ref, ref1, results;
          console.info(msg.files);
          files = [];
          ref = msg.files;
          for (i = 0, len = ref.length; i < len; i++) {
            f = ref[i];
            if (f.file.startsWith("lib-")) {
              files.push(f);
            }
          }
          if (files.length === 0) {
            ref1 = msg.files;
            for (j = 0, len1 = ref1.length; j < len1; j++) {
              f = ref1[j];
              if (!f.file.includes("demo") && !f.file.includes("main") && !f.file.includes("test") && !f.file.includes("example")) {
                files.push(f);
              }
            }
          }
          if (files.length === 0) {
            files = msg.files;
          }
          results = [];
          for (k = 0, len2 = files.length; k < len2; k++) {
            f = files[k];
            results.push((function(f) {
              var name;
              name = f.file;
              if (name.startsWith("lib-")) {
                name = name.substring(4);
              }
              name = "lib-" + (RegexLib.fixFilename(lib.nick)) + "-" + (RegexLib.fixFilename(lib.slug)) + "-" + (name.substring(0, name.length - 3));
              return _this.app.client.sendRequest({
                name: "read_project_file",
                project: id,
                file: "ms/" + f.file
              }, function(msg) {
                console.info(msg.content);
                return _this.app.project.writeSourceFile(name, msg.content);
              });
            })(f));
          }
          return results;
        };
      })(this));
    }
  };

  LibManager.prototype.remove = function(id) {
    var file, i, j, len, len1, lib, list, ref, results, start;
    lib = this.known_libs[id];
    if (lib != null) {
      start = "lib-" + (RegexLib.fixFilename(lib.nick)) + "-" + (RegexLib.fixFilename(lib.slug));
      list = [];
      ref = this.app.project.source_list;
      for (i = 0, len = ref.length; i < len; i++) {
        file = ref[i];
        if (file.name.startsWith(start)) {
          list.push(file);
        }
      }
      results = [];
      for (j = 0, len1 = list.length; j < len1; j++) {
        file = list[j];
        results.push(this.app.client.sendRequest({
          name: "delete_project_file",
          project: this.app.project.id,
          file: "ms/" + file.name + ".ms"
        }, (function(_this) {
          return function(msg) {
            console.info(msg);
            return _this.app.project.updateSourceList();
          };
        })(this)));
      }
      return results;
    }
  };

  return LibManager;

})();
