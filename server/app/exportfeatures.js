var JSZip, Jimp, JobQueue, JsMangle, JsStrip, LanguageExtensions, Mp3Encoder, SERVER_EXPORT_README, TIBER_PARTS, fs, pug, tiberCodeOnly, tiberPartsNotNeeded, tiberShrink;

JsStrip = require(__dirname + "/../jsstrip.js");

JsMangle = require(__dirname + "/../jsmangle.js");

TIBER_PARTS = {
  "time12.js": [/\btime\s*\./, /\bswarm\s+of\b/, /\btimeless\b/, /\bforecast\b/, /\bwhatif\b/, /\bretro\b/, /\breplay\b/, /\bnetwork\b/, /\bonline\b/, /\bshowDebugOverlay\b/, /\.each\b/, /\bsave\s*\.\s*(game|loadGame|hasGame|gameInfo|deleteGame)\b/, /\bTiber\s*\.\s*(frameRate|renderScale|fps|smooth|tickRate|resolution|frameWidth|frameHeight|shaderScale)\b/],
  "net12.js": [/\bnetwork\b/, /\bonline\b/],
  "gpu12.js": [/\bshader\s+\w+\s*\(/, /\bglsl\s+\w+\s*\(/, /\.drawPoints\s*\(/, /\.moveOnChip\s*\(/, /\beffects\s*\.\s*(filter|filters|clearFilters)\b/],
  "light12.js": [/\blighting\s*\./, /\beffects\s*\./, /\bscreen\s*\.\s*(light|spotlight|sunlight|glow|mirror|water|lens|shockwave|reflect)\b/, /\.lights\s*\(/],
  "physics12.js": [/\bphysics\s*\./],
  "capture12.js": [/\bcapture\s*\./],
  "translate12.js": [/\bTiber\s*\.\s*(translate|translated|translateFrom)\b/],
  "html12.js": [/(?:^|\n)[ \t]*html[ \t]+[A-Za-z_][\w-]*[ \t\r]*(?:\n|$)/, /\bTiber\s*\.\s*html\b/],
  "check12.js": [],
  "fast12.js": [/\bfast\b/, /\bbuffer\s*\(/, /\bwasm\s*\./, /\bTiber\s*\.\s*forge\b/]
};

tiberCodeOnly = function(src) {
  var c, i, j, n, out, q;
  out = "";
  i = 0;
  n = src.length;
  while (i < n) {
    c = src[i];
    if (c === '"' || c === "'") {
      q = c;
      i++;
      while (i < n && src[i] !== q && src[i] !== "\n") {
        i += src[i] === "\\" ? 2 : 1;
      }
      i++;
      out += '""';
    } else if (c === "/" && src[i + 1] === "/") {
      while (i < n && src[i] !== "\n") {
        i++;
      }
    } else if (c === "/" && src[i + 1] === "*") {
      j = src.indexOf("*/", i + 2);
      i = j < 0 ? n : j + 2;
      out += " ";
    } else {
      out += c;
      i++;
    }
  }
  return out;
};

tiberPartsNotNeeded = function(language, source) {
  var code, list, name, results;
  if (language !== "tiberscript") {
    return [];
  }
  code = tiberCodeOnly(source);
  results = [];
  for (name in TIBER_PARTS) {
    list = TIBER_PARTS[name];
    if (!list.some(function(re) {
      return re.test(code);
    })) {
      results.push(name);
    }
  }
  return results;
};

tiberShrink = function(data) {
  return JsStrip.stripSafe(JsMangle.mangleSafe(data));
};

fs = require("fs");

Jimp = require(__dirname + "/../jimpcompat.js");

JSZip = require("jszip");

pug = require("pug");

JobQueue = require(__dirname + "/jobqueue.js");

LanguageExtensions = require(__dirname + "/../languageextensions.js");

Mp3Encoder = require(__dirname + "/mp3encoder.js");

this.ExportFeatures = (function() {
  function ExportFeatures(webapp) {
    this.webapp = webapp;
    this.addSpritesExport();
    this.addPublishHTML();
    this.addProjectFilesExport();
  }

  ExportFeatures.prototype.addProjectFilesExport = function() {
    return this.webapp.app.get(/^\/[^\/\|\?\&\.]+\/[^\/\|\?\&\.]+\/([^\/\|\?\&\.]+\/)?export\/project\/$/, (function(_this) {
      return function(req, res) {
        var HH, MM, SS, access, date, dd, f, files, fn, folders, k, key, last_modified, len, manager, mm, project, projectInfo, queue, ref, user, value, yyyy, zip;
        access = _this.webapp.getProjectAccess(req, res);
        if (access == null) {
          return;
        }
        user = access.user;
        project = access.project;
        manager = _this.webapp.getProjectManager(project);
        folders = _this.getFoldersWithTypes();
        projectInfo = _this.prepareExportProjectInfo(project);
        if (projectInfo.files != null) {
          files = {};
          ref = projectInfo.files;
          for (key in ref) {
            value = ref[key];
            files[/^music\/.*\.wav$/i.test(key) ? key.replace(/\.wav$/i, ".mp3") : key] = value;
          }
          projectInfo.files = files;
        }
        date = new Date();
        if (project.last_modified) {
          date.setTime(project.last_modified);
        }
        yyyy = (date.getFullYear()).toString().padStart(4, '0000');
        mm = (date.getMonth() + 1).toString().padStart(2, '0');
        dd = (date.getDate()).toString().padStart(2, '0');
        HH = (date.getHours()).toString().padStart(2, '0');
        MM = (date.getMinutes()).toString().padStart(2, '0');
        SS = (date.getSeconds()).toString().padStart(2, '0');
        last_modified = "" + yyyy + mm + dd + "-" + HH + MM + SS;
        zip = new JSZip;
        queue = new JobQueue(function() {
          return zip.generateAsync({
            type: "nodebuffer"
          }).then(function(content) {
            res.setHeader("Content-Type", "application/zip");
            res.setHeader("Content-Disposition", "attachement; filename=\"" + project.slug + "_" + last_modified + "_archive.zip\"");
            return res.send(content);
          });
        });
        zip.file("project.json", JSON.stringify(projectInfo));
        fn = function(f) {
          return _this.enqueueFolderZipping(zip, queue, manager, user, project, f.name, f.fileType);
        };
        for (k = 0, len = folders.length; k < len; k++) {
          f = folders[k];
          fn(f);
        }
        return queue.start();
      };
    })(this));
  };

  ExportFeatures.prototype.enqueueFolderZipping = function(zip, queue, manager, user, project, folder, fileType) {
    return queue.add((function(_this) {
      return function() {
        return manager.listFiles(folder, function(files) {
          var f, fn, k, len;
          fn = function(f) {
            return queue.add(function() {
              return _this.webapp.server.content.files.read(user.id + "/" + project.id + "/" + folder + "/" + f.file, fileType, function(content) {
                var name;
                if (content != null) {
                  name = f.file.replace(/-/g, "/");
                  name = LanguageExtensions.toExportName(name, project.language);
                  if (folder === "music" && /\.wav$/i.test(f.file)) {
                    Mp3Encoder.encode(user.id + "/" + project.id + "/music/" + f.file + "@" + f.version + "@" + content.length, content, function(mp3) {
                      if (mp3 != null) {
                        zip.folder(folder).file(name.replace(/\.wav$/i, ".mp3"), mp3);
                      } else {
                        zip.folder(folder).file(name, content);
                      }
                      return queue.next();
                    });
                    return;
                  }
                  zip.folder(folder).file(name, content);
                }
                return queue.next();
              });
            });
          };
          for (k = 0, len = files.length; k < len; k++) {
            f = files[k];
            fn(f);
          }
          return queue.next();
        });
      };
    })(this));
  };

  ExportFeatures.prototype.getFoldersWithTypes = function() {
    var folders;
    return folders = [
      {
        name: "sprites",
        fileType: "binary"
      }, {
        name: "ms",
        fileType: "text"
      }, {
        name: "doc",
        fileType: "text"
      }, {
        name: "maps",
        fileType: "text"
      }, {
        name: "sounds",
        fileType: "binary"
      }, {
        name: "sounds_th",
        fileType: "binary"
      }, {
        name: "music",
        fileType: "binary"
      }, {
        name: "music_th",
        fileType: "binary"
      }, {
        name: "assets",
        fileType: "binary"
      }, {
        name: "assets_th",
        fileType: "binary"
      }
    ];
  };

  ExportFeatures.prototype.prepareExportProjectInfo = function(project) {
    return {
      owner: project.owner.nick,
      title: project.title,
      slug: project.slug,
      tags: project.tags,
      orientation: project.orientation,
      aspect: project.aspect,
      platforms: project.platforms,
      controls: project.controls,
      type: project.type,
      language: project.language,
      graphics: project.graphics,
      networking: project.networking,
      libs: project.libs,
      tabs: project.tabs,
      plugins: project.plugins,
      libraries: project.libraries,
      date_created: project.date_created,
      last_modified: project.last_modified,
      first_published: project.first_published,
      files: project.files,
      description: project.description
    };
  };

  ExportFeatures.prototype.addSpritesExport = function() {
    return this.webapp.app.get(/^\/[^\/\|\?\&\.]+\/[^\/\|\?\&\.]+\/([^\/\|\?\&\.]+\/)?export\/sprites\/$/, (function(_this) {
      return function(req, res) {
        var access, manager, project, queue, user, zip;
        access = _this.webapp.getProjectAccess(req, res);
        if (access == null) {
          return;
        }
        user = access.user;
        project = access.project;
        manager = _this.webapp.getProjectManager(project);
        zip = new JSZip;
        queue = new JobQueue(function() {
          return zip.generateAsync({
            type: "nodebuffer"
          }).then(function(content) {
            res.setHeader("Content-Type", "application/zip");
            res.setHeader("Content-Disposition", "attachement; filename=\"" + project.slug + "_sprites.zip\"");
            return res.send(content);
          });
        });
        queue.add(function() {
          return manager.listFiles("sprites", function(sprites) {
            var fn, k, len, s;
            fn = function(s) {
              return queue.add(function() {
                return _this.webapp.server.content.files.read(user.id + "/" + project.id + "/sprites/" + s.file, "binary", function(content) {
                  if (content != null) {
                    zip.file(s.file.replace(/-/g, "/"), content);
                  }
                  return queue.next();
                });
              });
            };
            for (k = 0, len = sprites.length; k < len; k++) {
              s = sprites[k];
              fn(s);
            }
            return queue.next();
          });
        });
        queue.add(function() {
          return manager.listFiles("doc", function(docs) {
            var doc, fn, k, len;
            fn = function(doc) {
              return queue.add(function() {
                return _this.webapp.server.content.files.read(user.id + "/" + project.id + "/doc/" + doc.file, "text", function(content) {
                  if (content != null) {
                    zip.file(doc.file, content);
                  }
                  return queue.next();
                });
              });
            };
            for (k = 0, len = docs.length; k < len; k++) {
              doc = docs[k];
              fn(doc);
            }
            return queue.next();
          });
        });
        return queue.start();
      };
    })(this));
  };

  ExportFeatures.prototype.addPublishHTML = function() {
    return this.webapp.app.get(/^\/[^\/\|\?\&\.]+\/[^\/\|\?\&\.]+\/([^\/\|\?\&\.]+\/)?publish\/html\/$/, (function(_this) {
      return function(req, res) {
        var access, as_build, assets_list, fn, fonts, fullsource, g, i, images, k, l, len, len1, len2, len3, lib, libs, manager, maps_dict, music_list, o, offline, optlib, p, proglang, project, queue, r, ref, ref1, ref2, s, sounds_list, sources, tiber_libraries, user, wrapsource, zip, zipped;
        if ((req.query != null) && (req.query.server != null)) {
          return _this.publishServer(req, res);
        }
        access = _this.webapp.getProjectAccess(req, res);
        if (access == null) {
          return;
        }
        user = access.user;
        project = access.project;
        manager = _this.webapp.getProjectManager(project);
        zip = new JSZip;
        maps_dict = {};
        images = [];
        assets_list = [];
        fonts = [];
        sounds_list = [];
        music_list = [];
        fullsource = "\n\n";
        sources = {};
        as_build = null;
        tiber_libraries = [];
        offline = {};
        wrapsource = function(s) {
          return s;
        };
        if (project.language === "microscript_v2") {
          wrapsource = function(s, f) {
            if (/^\s*\/\/\s*javascript\s*\n/.test(s)) {
              return '\nsystem.javascript("""\n\n' + s.replace(/\\/g, "\\\\") + '\n\n""")\n';
            } else {
              return "\n// file: " + f + "\nfunction()\n" + s + "\nend()\n";
            }
          };
        }
        libs = [];
        if ((project.graphics != null) && typeof project.graphics === "string") {
          g = project.graphics.toLowerCase();
          p = _this.webapp.concatenator.findAltPlayer(g);
          if (p) {
            libs = [].concat(p.lib_path);
          }
        }
        ref = project.libs;
        for (k = 0, len = ref.length; k < len; k++) {
          optlib = ref[k];
          lib = _this.webapp.concatenator.findOptionalLib(optlib);
          if (lib) {
            libs.push(lib.lib_path);
          }
        }
        proglang = _this.webapp.concatenator.language_engines[project.language];
        if ((proglang != null) && proglang.scripts) {
          ref1 = proglang.scripts;
          for (l = 0, len1 = ref1.length; l < len1; l++) {
            s = ref1[l];
            libs.push("../static" + s);
          }
        }
        if ((proglang != null) && (proglang.lib_path != null)) {
          ref2 = proglang.lib_path;
          for (o = 0, len2 = ref2.length; o < len2; o++) {
            s = ref2[o];
            libs.push(s);
          }
        }
        queue = new JobQueue(function() {
          var code, export_funk, html, idx, len3, len4, mani, part, r, ref3, resources, t, used;
          resources = JSON.stringify({
            images: images,
            assets: assets_list,
            maps: maps_dict,
            sounds: sounds_list,
            music: music_list
          });
          resources = "var resources = " + resources + ";\n";
          resources += "var graphics = \"" + project.graphics + "\";\n";
          if ((as_build != null) && as_build.ok) {
            resources += "window.ms_as_wasm = " + (JSON.stringify(as_build)) + ";\n";
          }
          if (project.language === "tiberscript" && tiber_libraries.length > 0) {
            code = tiberCodeOnly(fullsource);
            used = {};
            for (r = 0, len3 = tiber_libraries.length; r < len3; r++) {
              lib = tiber_libraries[r];
              if (new RegExp("\\bTiber\\s*\\.\\s*" + lib.name + "\\b").test(code)) {
                used[lib.name] = {
                  source: lib.source,
                  exports: lib.exports,
                  project: lib.project
                };
              }
            }
            resources += "window.ms_tiber_libraries = " + (JSON.stringify(used).replace(/</g, "\\u003c")) + ";\n";
          }
          export_funk = pug.compileFile("../templates/export/html.pug");
          ref3 = tiberPartsNotNeeded(project.language, fullsource);
          for (t = 0, len4 = ref3.length; t < len4; t++) {
            part = ref3[t];
            idx = libs.indexOf(part);
            if (idx >= 0) {
              libs.splice(idx, 1);
              zip.remove(part);
            }
          }
          html = export_funk({
            user: user,
            javascript_files: libs.concat(["microengine.js"]),
            fonts: fonts,
            game: {
              name: project.slug,
              title: project.title,
              author: user.nick,
              iconversion: ((project.files != null) && (project.files["sprites/icon.png"] != null) && project.files["sprites/icon.png"].version) || Date.now(),
              resources: resources,
              orientation: project.orientation,
              aspect: project.aspect,
              libs: JSON.stringify(project.libs),
              code: JSON.stringify(fullsource).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029"),
              sources: JSON.stringify(sources).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029"),
              language: project.language,
              use_server: project.networking || false
            }
          });
          zip.file("index.html", html);
          mani = _this.webapp.manifest_template.toString().replace(/SCOPE/g, "");
          mani = mani.toString().replace("APPNAME", project.title);
          mani = mani.toString().replace("APPSHORTNAME", project.title);
          mani = mani.toString().replace("ORIENTATION", project.orientation);
          mani = mani.toString().replace(/USER/g, user.nick);
          mani = mani.toString().replace(/PROJECT/g, project.slug);
          mani = mani.toString().replace(/ICONVERSION/g, "0");
          mani = mani.replace("START_URL", ".");
          zip.file("manifest.json", mani);
          zip.file("microengine.js", _this.webapp.concatenator.getEngineExport(project.graphics));
          zip.file("offline.js", "window.ms_offline = " + (JSON.stringify(offline)) + ";\n");
          return zip.generateAsync({
            type: "nodebuffer"
          }).then(function(content) {
            res.setHeader("Content-Type", "application/zip");
            res.setHeader("Content-Disposition", "attachement; filename=\"" + project.slug + ".zip\"");
            res.setHeader("Cache-Control", "no-cache");
            return res.send(content);
          });
        });
        zipped = {};
        fn = function(lib, i) {
          return queue.add(function() {
            return fs.readFile(lib, function(err, data) {
              var parts;
              if (data != null) {
                data = data.toString("utf-8");
                if (/languages\/tiberscript(11)?\//.test(lib)) {
                  data = tiberShrink(data);
                }
                parts = lib.split("/");
                lib = parts[parts.length - 1];
                if (zipped[lib]) {
                  lib = parts[parts.length - 2] + "-" + lib;
                }
                zipped[lib] = true;
                libs[i] = lib;
                zip.file(lib, data);
              }
              return queue.next();
            });
          });
        };
        for (i = r = 0, len3 = libs.length; r < len3; i = ++r) {
          lib = libs[i];
          fn(lib, i);
        }
        if (project.language === "tiberscript") {
          queue.add(function() {
            return _this.webapp.server.tiber_libraries.list(user.id, true, function(list) {
              tiber_libraries = list || [];
              return queue.next();
            });
          });
        }
        queue.add(function() {
          return manager.listFiles("sprites", function(sprites) {
            var fn1, len4, t;
            fn1 = function(s) {
              return queue.add(function() {
                return _this.webapp.server.content.files.read(user.id + "/" + project.id + "/sprites/" + s.file, "binary", function(content) {
                  if (content != null) {
                    zip.file("sprites/" + s.file, content);
                    images.push(s);
                  }
                  return queue.next();
                });
              });
            };
            for (t = 0, len4 = sprites.length; t < len4; t++) {
              s = sprites[t];
              fn1(s);
            }
            return queue.next();
          });
        });
        queue.add(function() {
          return manager.listFiles("maps", function(maps) {
            var fn1, len4, map, t;
            fn1 = function(map) {
              return queue.add(function() {
                return _this.webapp.server.content.files.read(user.id + "/" + project.id + "/maps/" + map.file, "text", function(content) {
                  if (content != null) {
                    maps_dict[map.file.split(".")[0].replace(/-/g, "/")] = content;
                  }
                  return queue.next();
                });
              });
            };
            for (t = 0, len4 = maps.length; t < len4; t++) {
              map = maps[t];
              fn1(map);
            }
            return queue.next();
          });
        });
        queue.add(function() {
          return manager.listFiles("sounds", function(sounds) {
            var fn1, len4, t;
            fn1 = function(s) {
              return queue.add(function() {
                return _this.webapp.server.content.files.read(user.id + "/" + project.id + "/sounds/" + s.file, "binary", function(content) {
                  if (content != null) {
                    zip.file("sounds/" + s.file, content);
                    offline["sounds/" + s.file] = Buffer.from(content).toString("base64");
                    sounds_list.push(s);
                  }
                  return queue.next();
                });
              });
            };
            for (t = 0, len4 = sounds.length; t < len4; t++) {
              s = sounds[t];
              fn1(s);
            }
            return queue.next();
          });
        });
        queue.add(function() {
          return manager.listFiles("music", function(music) {
            var fn1, len4, m, t;
            fn1 = function(m) {
              return queue.add(function() {
                return _this.webapp.server.content.files.read(user.id + "/" + project.id + "/music/" + m.file, "binary", function(content) {
                  if (content == null) {
                    return queue.next();
                  }
                  if (/\.wav$/i.test(m.file)) {
                    return Mp3Encoder.encode(user.id + "/" + project.id + "/music/" + m.file + "@" + m.version + "@" + content.length, content, function(mp3) {
                      var name;
                      if (mp3 != null) {
                        name = m.file.replace(/\.wav$/i, ".mp3");
                        zip.file("music/" + name, mp3);
                        music_list.push(Object.assign({}, m, {
                          file: name
                        }));
                      } else {
                        zip.file("music/" + m.file, content);
                        music_list.push(m);
                      }
                      return queue.next();
                    });
                  } else {
                    zip.file("music/" + m.file, content);
                    music_list.push(m);
                    return queue.next();
                  }
                });
              });
            };
            for (t = 0, len4 = music.length; t < len4; t++) {
              m = music[t];
              fn1(m);
            }
            return queue.next();
          });
        });
        queue.add(function() {
          return manager.listFiles("assets", function(assets) {
            var asset, fn1, len4, t;
            fn1 = function(asset) {
              return queue.add(function() {
                return _this.webapp.server.content.files.read(user.id + "/" + project.id + "/assets/" + asset.file, "binary", function(content) {
                  if (content != null) {
                    zip.file("assets/" + asset.file, content);
                    offline["assets/" + asset.file] = Buffer.from(content).toString("base64");
                    assets_list.push(asset);
                  }
                  return queue.next();
                });
              });
            };
            for (t = 0, len4 = assets.length; t < len4; t++) {
              asset = assets[t];
              fn1(asset);
            }
            return queue.next();
          });
        });
        queue.add(function() {
          return manager.listFiles("doc", function(docs) {
            var doc, fn1, len4, t;
            fn1 = function(doc) {
              return queue.add(function() {
                return _this.webapp.server.content.files.read(user.id + "/" + project.id + "/doc/" + doc.file, "text", function(content) {
                  if (content != null) {
                    zip.file(doc.file, content);
                  }
                  return queue.next();
                });
              });
            };
            for (t = 0, len4 = docs.length; t < len4; t++) {
              doc = docs[t];
              fn1(doc);
            }
            return queue.next();
          });
        });
        queue.add(function() {
          return manager.listFiles("ms", function(ms) {
            var fn1, len4, src, t;
            fn1 = function(src) {
              return queue.add(function() {
                return _this.webapp.server.content.files.read(user.id + "/" + project.id + "/ms/" + src.file, "text", function(content) {
                  if (content != null) {
                    fullsource += wrapsource(content, src.file.replace(/-/g, "/")) + "\n\n";
                    sources[src.file.split(".")[0]] = content;
                  }
                  return queue.next();
                });
              });
            };
            for (t = 0, len4 = ms.length; t < len4; t++) {
              src = ms[t];
              fn1(src);
            }
            queue.add(function() {
              var joined, names, own;
              if (project.language !== "assemblyscript" || (_this.webapp.as_compiler == null)) {
                return queue.next();
              }
              names = Object.keys(sources).filter(function(n) {
                return !/^lib-/.test(n);
              }).sort(function(a, b) {
                if (a === "main") {
                  return -1;
                } else if (b === "main") {
                  return 1;
                } else if (a < b) {
                  return -1;
                } else {
                  return 1;
                }
              });
              names = names.concat(Object.keys(sources).filter(function(n) {
                return /^lib-/.test(n);
              }));
              own = function(path) {
                var base;
                base = path.replace(/^.*\//, "").replace(/\.ts$/, "");
                return (sources[base] != null) || (sources["lib-" + base] != null);
              };
              joined = names.map(function(n) {
                return sources[n].replace(/^[ \t]*import\s+[\s\S]*?\s+from\s+(["'])([^"']+)\1[ \t]*;?/gm, function(all, q, path) {
                  if (own(path)) {
                    return all.replace(/[^\n]/g, "");
                  } else {
                    return all;
                  }
                });
              }).join("\n");
              return _this.webapp.as_compiler.compileSource(joined).then(function(built) {
                as_build = built;
                return queue.next();
              })["catch"](function() {
                return queue.next();
              });
            });
            queue.add(function() {
              var font, len5, ref3, u;
              ref3 = _this.webapp.fonts.fonts;
              for (u = 0, len5 = ref3.length; u < len5; u++) {
                font = ref3[u];
                if (font === "BitCell" || fullsource.indexOf("\"" + font + "\"") >= 0) {
                  fonts.push(font);
                  (function(font) {
                    return queue.add(function() {
                      return _this.webapp.fonts.read(font, function(data) {
                        if (data != null) {
                          zip.file("fonts/" + font + ".ttf", data);
                        }
                        return queue.next();
                      });
                    });
                  })(font);
                }
              }
              return queue.next();
            });
            return queue.next();
          });
        });
        queue.add(function() {
          var path;
          path = user.id + "/" + project.id + "/sprites/icon.png";
          path = _this.webapp.server.content.files.folder + "/" + _this.webapp.server.content.files.sanitize(path);
          return Jimp.read(path, function(err, img) {
            var fn1, len4, ref3, size, t;
            if (!err) {
              ref3 = [16, 32, 64, 180, 192, 512, 1024];
              fn1 = function(size) {
                return queue.add(function() {
                  return img.clone().resize(size, size, Jimp.RESIZE_NEAREST_NEIGHBOR).getBuffer(Jimp.MIME_PNG, function(err, buffer) {
                    if (err) {
                      return queue.next();
                    } else {
                      zip.file("icon" + size + ".png", buffer);
                      return queue.next();
                    }
                  });
                });
              };
              for (t = 0, len4 = ref3.length; t < len4; t++) {
                size = ref3[t];
                fn1(size);
              }
            }
            return queue.next();
          });
        });
        return queue.start();
      };
    })(this));
  };

  ExportFeatures.prototype.publishServer = function(req, res) {
    var access, as_build, assets_list, fn, fonts, fullsource, g, i, images, k, l, len, len1, len2, len3, lib, libs, manager, maps_dict, music_list, o, optlib, proglang, project, queue, r, ref, ref1, ref2, s, server_src, sounds_list, sources, user, wrapsource, zip;
    access = this.webapp.getProjectAccess(req, res);
    if (access == null) {
      return;
    }
    user = access.user;
    project = access.project;
    manager = this.webapp.getProjectManager(project);
    zip = new JSZip;
    maps_dict = {};
    images = [];
    assets_list = [];
    fonts = [];
    sounds_list = [];
    music_list = [];
    fullsource = "\n\n";
    sources = {};
    server_src = "";
    wrapsource = function(s) {
      return s;
    };
    if (project.language === "microscript_v2") {
      wrapsource = function(s, f) {
        if (/^\s*\/\/\s*javascript\s*\n/.test(s)) {
          return '\nsystem.javascript("""\n\n' + s.replace(/\\/g, "\\\\") + '\n\n""")\n';
        } else {
          return "\n// file: " + f + "\nfunction()\n" + s + "\nend()\n";
        }
      };
    }
    libs = [];
    if ((project.graphics != null) && typeof project.graphics === "string") {
      g = project.graphics.toLowerCase();
      if (this.webapp.concatenator.alt_players[g] != null) {
        libs = [].concat(this.webapp.concatenator.alt_players[g].lib_path);
      }
    }
    ref = project.libs;
    for (k = 0, len = ref.length; k < len; k++) {
      optlib = ref[k];
      lib = this.webapp.concatenator.optional_libs[optlib];
      if (lib != null) {
        libs.push(lib.lib_path);
      }
    }
    proglang = this.webapp.concatenator.language_engines[project.language];
    if ((proglang != null) && proglang.scripts) {
      ref1 = proglang.scripts;
      for (l = 0, len1 = ref1.length; l < len1; l++) {
        s = ref1[l];
        libs.push("../static" + s);
      }
    }
    if ((proglang != null) && (proglang.lib_path != null)) {
      ref2 = proglang.lib_path;
      for (o = 0, len2 = ref2.length; o < len2; o++) {
        s = ref2[o];
        libs.push(s);
      }
    }
    as_build = null;
    queue = new JobQueue((function(_this) {
      return function() {
        var as_line, config_json, doc_line, package_json, py_boot, resources, start_call;
        resources = JSON.stringify({
          images: images,
          assets: assets_list,
          maps: maps_dict,
          sounds: sounds_list,
          music: music_list
        });
        server_src += "\n\n" + (_this.webapp.concatenator.getServerEngineExport(project.graphics));
        as_line = (as_build != null) && as_build.ok ? "window.ms_as_wasm = " + (JSON.stringify(as_build)) + " ;" : "";
        start_call = "start() ;";
        if (project.language === "python") {
          py_boot = "import traceback\nimport sys\n\ndef execute(str,filename):\n  try:\n    code = compile(str,filename,\"exec\")\n    return exec(code,globals())\n  except BaseException as err:\n    exp = traceback.format_exception(err)\n    try:\n      sys.stderr.write(exp)\n    except BaseException:\n      print(\"\".join(exp))\n";
          start_call = "global.__BRYTHON__ = __BRYTHON__ ; global.$B = __BRYTHON__ ; brython({ debug: 0 }) ; __BRYTHON__.run_script(" + (JSON.stringify(py_boot)) + ", \"__main__\", \"\", true) ; var py_main = __BRYTHON__.imported[\"__main__\"] ; py_main.window = __BRYTHON__.jsobj2pyobj(global) ; global.python = function(src, name) { return py_main.execute(src, name) ; } ; start() ;";
        }
        doc_line = project.language === "python" ? 'global.document = { readyState: "complete", currentScript: { src: "brython.js", getAttribute: function() { return null } }, documentElement: {}, head: { appendChild: function() {} }, body: { appendChild: function() {} }, getElementsByTagName: function() { return [{ src: "brython.js", getAttribute: function() { return null } }] }, querySelectorAll: function() { return [] }, querySelector: function() { return null }, getElementById: function() { return null }, createElement: function() { return { style: {}, setAttribute: function() {}, appendChild: function() {} } }, addEventListener: function() {}, removeEventListener: function() {}, dispatchEvent: function() { return true } } ;' : "";
        server_src = "var window = global ;\nglobal.window = global ;\nglobal.self = global ;\n" + doc_line + "\n\nvar start = function() {\n  window.player = new this.Player(function(event) {\n    if (event.name == \"started\") {\n      // signal that the game is started\n    }\n    else if (event.name == \"log\") {\n      // console.info(event.data) ;\n    }\n  }) ;\n}\n\nvar resources = " + resources + ";\nvar graphics = \"" + project.graphics + "\";\n" + as_line + "\n\nglobal.location = {\n  pathname: \"\",\n  hash: \"\"\n}\nglobal.navigator = {\n  language: \"en\"\n}\n\nwindow.ms_libs = [] ;\n\nserver_code = " + (JSON.stringify(fullsource)) + " ;\nserver_sources = " + (JSON.stringify(sources)) + " ;\n      " + server_src + "\n\nfor (const prop in this) {\n  global[prop] = this[prop] ;\n}\n\nvar fs = require(\"fs\") ;\nfs.readFile(\"./config.json\",(err,data)=> {\n  global.server_port = 3000 ;\n  if (! err) {\n    console.info(\"config.json loaded\") ;\n    try {\n      var config = JSON.parse(data) ;\n      global.server_port = config.port || 3000 ;\n    } catch (err) {\n      console.info(\"could not parse config file\") ;\n    }\n  } else {\n    console.info(\"could not read config file\") ;\n  }\n  console.info( \"starting with port set to: \"+global.server_port ) ;\n  " + start_call + "\n}) ;";
        zip.file("server.js", server_src);
        package_json = {
          name: project.slug,
          version: "1.0.0",
          description: "",
          main: "server.js",
          scripts: {
            start: "node server.js"
          },
          author: project.owner.nick,
          license: "",
          dependencies: {
            ws: "^8.10.0"
          }
        };
        config_json = {
          port: 3000
        };
        zip.file("package.json", JSON.stringify(package_json, null, 2));
        zip.file("config.json", JSON.stringify(config_json, null, 2));
        zip.file("README.md", SERVER_EXPORT_README);
        return zip.generateAsync({
          type: "nodebuffer"
        }).then(function(content) {
          res.setHeader("Content-Type", "application/zip");
          res.setHeader("Content-Disposition", "attachement; filename=\"" + project.slug + ".zip\"");
          res.setHeader("Cache-Control", "no-cache");
          return res.send(content);
        });
      };
    })(this));
    fn = (function(_this) {
      return function(lib, i) {
        return queue.add(function() {
          return fs.readFile(lib, function(err, data) {
            if (data != null) {
              data = data.toString("utf-8");
              if (/languages\/tiberscript(11)?\//.test(lib)) {
                data = tiberShrink(data);
              }
              if (/^!function\(\w,\w\)\{"object"==typeof exports/.test(data)) {
                data = "(function(){ var exports, module, define ;\n" + data + "\n}).call(global) ;";
              }
              server_src += "\n\n" + data;
            }
            return queue.next();
          });
        });
      };
    })(this);
    for (i = r = 0, len3 = libs.length; r < len3; i = ++r) {
      lib = libs[i];
      fn(lib, i);
    }
    queue.add((function(_this) {
      return function() {
        return manager.listFiles("maps", function(maps) {
          var fn1, len4, map, t;
          fn1 = function(map) {
            return queue.add(function() {
              return _this.webapp.server.content.files.read(user.id + "/" + project.id + "/maps/" + map.file, "text", function(content) {
                if (content != null) {
                  maps_dict[map.file.split(".")[0].replace(/-/g, "/")] = content;
                }
                return queue.next();
              });
            });
          };
          for (t = 0, len4 = maps.length; t < len4; t++) {
            map = maps[t];
            fn1(map);
          }
          return queue.next();
        });
      };
    })(this));
    queue.add((function(_this) {
      return function() {
        return manager.listFiles("ms", function(ms) {
          var fn1, len4, src, t;
          fn1 = function(src) {
            return queue.add(function() {
              return _this.webapp.server.content.files.read(user.id + "/" + project.id + "/ms/" + src.file, "text", function(content) {
                if (content != null) {
                  fullsource += wrapsource(content, src.file.replace(/-/g, "/")) + "\n\n";
                  sources[src.file.split(".")[0]] = content;
                }
                return queue.next();
              });
            });
          };
          for (t = 0, len4 = ms.length; t < len4; t++) {
            src = ms[t];
            fn1(src);
          }
          queue.add(function() {
            var joined, names, own;
            if (project.language !== "assemblyscript" || (_this.webapp.as_compiler == null)) {
              return queue.next();
            }
            names = Object.keys(sources).filter(function(n) {
              return !/^lib-/.test(n);
            }).sort(function(a, b) {
              if (a === "main") {
                return -1;
              } else if (b === "main") {
                return 1;
              } else if (a < b) {
                return -1;
              } else {
                return 1;
              }
            });
            names = names.concat(Object.keys(sources).filter(function(n) {
              return /^lib-/.test(n);
            }));
            own = function(path) {
              var base;
              base = path.replace(/^.*\//, "").replace(/\.ts$/, "");
              return (sources[base] != null) || (sources["lib-" + base] != null);
            };
            joined = names.map(function(n) {
              return sources[n].replace(/^[ \t]*import\s+[\s\S]*?\s+from\s+(["'])([^"']+)\1[ \t]*;?/gm, function(all, q, path) {
                if (own(path)) {
                  return all.replace(/[^\n]/g, "");
                } else {
                  return all;
                }
              });
            }).join("\n");
            return _this.webapp.as_compiler.compileSource(joined).then(function(built) {
              as_build = built;
              return queue.next();
            })["catch"](function() {
              return queue.next();
            });
          });
          return queue.next();
        });
      };
    })(this));
    return queue.start();
  };

  return ExportFeatures;

})();

SERVER_EXPORT_README = "# Running your microStudio game server\n\nPreliminary step: you should have NodeJS installed on your server.\n\nAfter unzipping the server export and changing directory to the folder containing this README:\n\n* Run `npm install`\n* Edit `config.json` to set the desired port for your game server\n* Run `npm run start` to start your game server\n\nYou can test your server by running your game locally. You should set the address of your own server\nwhen creating a new ServerConnection from the client, example: `connection = new ServerConnection('ws://127.0.0.1:3000')`.\n\nWhat runs on the server: the game's own `serverInit()` and `serverUpdate()`, written in microScript,\nJavaScript or Python, with `server = new Server()` (`Server.new()` in Python). A TiberScript 1.2 game that\nplays `online` needs no server code of its own: the engine's relay runs here, with its rooms.\n\nEvery file of the game is loaded, libraries first, and the game's maps are there. The screen, the sound,\nthe keys and the pages over the game are not: code that touches them as the game loads does nothing here.";

module.exports = this.ExportFeatures;
