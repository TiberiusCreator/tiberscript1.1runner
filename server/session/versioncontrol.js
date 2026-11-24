var AUTO_KEEP, FOLDERS, MAX_VERSIONS, TEXT, THUMBS, crypto,
  indexOf = [].indexOf || function(item) { for (var i = 0, l = this.length; i < l; i++) { if (i in this && this[i] === item) return i; } return -1; };

crypto = require("crypto");

FOLDERS = ["ms", "sprites", "maps", "sounds", "music", "assets", "doc"];

THUMBS = ["sounds_th", "music_th", "assets_th"];

TEXT = /\.(ms|json|md|txt|csv|html)$/;

MAX_VERSIONS = 400;

AUTO_KEEP = 25;

this.VersionControl = (function() {
  function VersionControl(project) {
    this.project = project;
    this.queue = [];
    this.busy = false;
    this.index = null;
  }

  VersionControl.prototype.root = function() {
    return this.project.owner.id + "/" + this.project.id;
  };

  VersionControl.prototype.base = function() {
    return (this.root()) + "/.versions";
  };

  VersionControl.prototype.store = function() {
    return this.project.content.files;
  };

  VersionControl.prototype.blobPath = function(h) {
    return (this.base()) + "/blobs/" + (h.substring(0, 2)) + "/" + h;
  };

  VersionControl.prototype.run = function(job) {
    this.queue.push(job);
    if (!this.busy) {
      return this.next();
    }
  };

  VersionControl.prototype.next = function() {
    var done, err, finished, job;
    if (this.queue.length === 0) {
      this.busy = false;
      return;
    }
    this.busy = true;
    job = this.queue.shift();
    finished = false;
    done = (function(_this) {
      return function() {
        if (finished) {
          return;
        }
        finished = true;
        return setTimeout((function() {
          return _this.next();
        }), 0);
      };
    })(this);
    try {
      return job(done);
    } catch (error) {
      err = error;
      console.error(err);
      return done();
    }
  };

  VersionControl.prototype.loadIndex = function(callback) {
    if (this.index != null) {
      return callback(this.index);
    }
    return this.store().read((this.base()) + "/index.json", "text", (function(_this) {
      return function(content) {
        var err, index;
        index = null;
        if (content != null) {
          try {
            index = JSON.parse(content);
          } catch (error) {
            err = error;
            console.error("versions index unreadable for project " + _this.project.id);
          }
        }
        index = index || {};
        if (index.versions == null) {
          index.versions = [];
        }
        if (index.settings == null) {
          index.settings = {
            auto: 0
          };
        }
        if (index.blobs == null) {
          index.blobs = {};
        }
        if (index.cache == null) {
          index.cache = {};
        }
        if (index.counter == null) {
          index.counter = 0;
        }
        _this.index = index;
        return callback(index);
      };
    })(this));
  };

  VersionControl.prototype.saveIndex = function(callback) {
    if (this.project.deleted) {
      return typeof callback === "function" ? callback() : void 0;
    }
    return this.store().write((this.base()) + "/index.json", JSON.stringify(this.index), (function(_this) {
      return function() {
        return typeof callback === "function" ? callback() : void 0;
      };
    })(this));
  };

  VersionControl.prototype.hash = function(buffer) {
    return crypto.createHash("sha1").update(buffer).digest("hex");
  };

  VersionControl.prototype.snapshot = function(callback, storeBlobs) {
    var entries, folders, hashNext, listNext, manifest;
    if (storeBlobs == null) {
      storeBlobs = true;
    }
    manifest = {
      files: {},
      thumbs: {}
    };
    folders = FOLDERS.concat(THUMBS);
    entries = [];
    listNext = (function(_this) {
      return function() {
        var folder;
        if (folders.length === 0) {
          return hashNext();
        }
        folder = folders.shift();
        return _this.store().list((_this.root()) + "/" + folder, function(list) {
          var f, j, len, ref;
          ref = list || [];
          for (j = 0, len = ref.length; j < len; j++) {
            f = ref[j];
            if (f.startsWith(".")) {
              continue;
            }
            entries.push({
              folder: folder,
              path: folder + "/" + f,
              thumb: indexOf.call(THUMBS, folder) >= 0
            });
          }
          return listNext();
        });
      };
    })(this);
    hashNext = (function(_this) {
      return function() {
        var e;
        if (entries.length === 0) {
          return callback(manifest);
        }
        e = entries.shift();
        return _this.store().stat((_this.root()) + "/" + e.path, function(stat) {
          var cached, finish, keep;
          if ((stat == null) || !stat.isFile()) {
            return hashNext();
          }
          cached = _this.index.cache[e.path];
          finish = function(h, size) {
            var info;
            _this.index.cache[e.path] = {
              s: size,
              m: stat.mtimeMs,
              h: h
            };
            if (e.thumb) {
              manifest.thumbs[e.path] = h;
            } else {
              info = _this.project.getFileInfo(e.path);
              manifest.files[e.path] = {
                h: h,
                s: size,
                v: info.version || 0,
                p: info.properties || {}
              };
            }
            return hashNext();
          };
          keep = storeBlobs || TEXT.test(e.path);
          if ((cached != null) && cached.s === stat.size && cached.m === stat.mtimeMs && (!keep || (_this.index.blobs[cached.h] != null))) {
            return finish(cached.h, stat.size);
          }
          return _this.store().read((_this.root()) + "/" + e.path, "binary", function(content) {
            var h;
            if (content == null) {
              return hashNext();
            }
            h = _this.hash(content);
            if (keep && (_this.index.blobs[h] == null) && !_this.project.deleted) {
              return _this.store().write(_this.blobPath(h), content, function() {
                _this.index.blobs[h] = content.length;
                return finish(h, content.length);
              });
            } else {
              return finish(h, content.length);
            }
          });
        });
      };
    })(this);
    return listNext();
  };

  VersionControl.prototype.signature = function(manifest) {
    var k, keys;
    keys = Object.keys(manifest.files).sort();
    return this.hash(Buffer.from(((function() {
      var j, len, results;
      results = [];
      for (j = 0, len = keys.length; j < len; j++) {
        k = keys[j];
        results.push(k + ":" + manifest.files[k].h);
      }
      return results;
    })()).join("\n")));
  };

  VersionControl.prototype.changes = function(a, b, callback) {
    var countNext, f, path, res, texts;
    a = a || {};
    res = {
      added: [],
      changed: [],
      removed: [],
      plus: 0,
      minus: 0
    };
    texts = [];
    for (path in b) {
      f = b[path];
      if (a[path] == null) {
        res.added.push(path);
        if (TEXT.test(path)) {
          texts.push([null, f.h, path]);
        }
      } else if (a[path].h !== f.h) {
        res.changed.push(path);
        if (TEXT.test(path)) {
          texts.push([a[path].h, f.h, path]);
        }
      }
    }
    for (path in a) {
      if (b[path] == null) {
        res.removed.push(path);
      }
    }
    countNext = (function(_this) {
      return function() {
        var ha, hb, ref;
        if (texts.length === 0) {
          return callback(res);
        }
        ref = texts.shift(), ha = ref[0], hb = ref[1], path = ref[2];
        return _this.readBlobText(ha, function(ta) {
          return _this.readBlobText(hb, function(tb) {
            var d;
            d = VersionControl.lineStats(ta || "", tb || "");
            res.plus += d.plus;
            res.minus += d.minus;
            return countNext();
          });
        });
      };
    })(this);
    return countNext();
  };

  VersionControl.prototype.readBlobText = function(h, callback) {
    if (h == null) {
      return callback(null);
    }
    return this.store().read(this.blobPath(h), "text", callback);
  };

  VersionControl.lineStats = function(a, b) {
    var bag, ea, eb, i, j, k, l, la, lb, minus, n, plus, ref, ref1, ref2, ref3, s;
    la = a.length ? a.split("\n") : [];
    lb = b.length ? b.split("\n") : [];
    s = 0;
    while (s < la.length && s < lb.length && la[s] === lb[s]) {
      s++;
    }
    ea = la.length - 1;
    eb = lb.length - 1;
    while (ea >= s && eb >= s && la[ea] === lb[eb]) {
      ea--;
      eb--;
    }
    bag = {};
    for (i = j = ref = s, ref1 = ea; j <= ref1; i = j += 1) {
      bag[la[i]] = (bag[la[i]] || 0) + 1;
    }
    plus = 0;
    for (i = l = ref2 = s, ref3 = eb; l <= ref3; i = l += 1) {
      if (bag[lb[i]] > 0) {
        bag[lb[i]]--;
      } else {
        plus++;
      }
    }
    minus = 0;
    for (k in bag) {
      n = bag[k];
      minus += n;
    }
    return {
      plus: plus,
      minus: minus
    };
  };

  VersionControl.prototype.summary = function(v) {
    return {
      id: v.id,
      name: v.name,
      note: v.note,
      date: v.date,
      author: v.author,
      auto: v.auto,
      star: v.star,
      kind: v.kind,
      count: Object.keys(v.files).length,
      size: v.size,
      changes: v.changes,
      meta: v.meta
    };
  };

  VersionControl.prototype.listing = function() {
    var v;
    return {
      versions: (function() {
        var j, len, ref, results;
        ref = this.index.versions;
        results = [];
        for (j = 0, len = ref.length; j < len; j++) {
          v = ref[j];
          results.push(this.summary(v));
        }
        return results;
      }).call(this),
      settings: this.index.settings
    };
  };

  VersionControl.prototype.meta = function() {
    return {
      title: this.project.title,
      language: this.project.language,
      graphics: this.project.graphics,
      libs: this.project.libs
    };
  };

  VersionControl.prototype.addVersion = function(options, callback) {
    return this.snapshot((function(_this) {
      return function(manifest) {
        var j, latest, ref, sig, v;
        sig = _this.signature(manifest);
        latest = _this.index.versions[_this.index.versions.length - 1];
        if ((latest != null) && latest.sig === sig && !options.force) {
          return callback({
            unchanged: true,
            version: _this.summary(latest)
          });
        }
        if (options.auto) {
          ref = _this.index.versions;
          for (j = ref.length - 1; j >= 0; j += -1) {
            v = ref[j];
            if (v.sig === sig) {
              return callback({
                unchanged: true,
                version: _this.summary(v)
              });
            }
          }
        }
        return _this.changes((latest != null ? latest.files : {}), manifest.files, function(changes) {
          var f, path, ref1, size;
          _this.index.counter += 1;
          size = 0;
          ref1 = manifest.files;
          for (path in ref1) {
            f = ref1[path];
            size += f.s;
          }
          v = {
            id: _this.index.counter,
            name: (options.name || "").toString().substring(0, 80) || ("Version " + _this.index.counter),
            note: (options.note || "").toString().substring(0, 2000),
            date: Date.now(),
            author: options.author,
            auto: options.auto === true,
            kind: options.kind || (options.auto ? "auto" : "manual"),
            star: false,
            files: manifest.files,
            thumbs: manifest.thumbs,
            sig: sig,
            size: size,
            changes: changes,
            meta: _this.meta()
          };
          _this.index.versions.push(v);
          _this.prune();
          return _this.collect(function() {
            return _this.saveIndex(function() {
              return callback({
                version: _this.summary(v)
              });
            });
          });
        });
      };
    })(this));
  };

  VersionControl.prototype.prune = function() {
    var autos, drop, i, results, v;
    autos = (function() {
      var j, len, ref, results;
      ref = this.index.versions;
      results = [];
      for (j = 0, len = ref.length; j < len; j++) {
        v = ref[j];
        if (v.auto && !v.star) {
          results.push(v);
        }
      }
      return results;
    }).call(this);
    if (autos.length > AUTO_KEEP) {
      drop = autos.slice(0, autos.length - AUTO_KEEP);
      this.index.versions = (function() {
        var j, len, ref, results;
        ref = this.index.versions;
        results = [];
        for (j = 0, len = ref.length; j < len; j++) {
          v = ref[j];
          if (drop.indexOf(v) < 0) {
            results.push(v);
          }
        }
        return results;
      }).call(this);
    }
    results = [];
    while (this.index.versions.length > MAX_VERSIONS) {
      i = 0;
      while (i < this.index.versions.length - 1 && this.index.versions[i].star) {
        i++;
      }
      results.push(this.index.versions.splice(i, 1));
    }
    return results;
  };

  VersionControl.prototype.collect = function(callback) {
    var f, funk, h, j, len, path, ref, ref1, ref2, unused, used, v;
    used = {};
    ref = this.index.versions;
    for (j = 0, len = ref.length; j < len; j++) {
      v = ref[j];
      ref1 = v.files;
      for (path in ref1) {
        f = ref1[path];
        used[f.h] = true;
      }
      ref2 = v.thumbs || {};
      for (path in ref2) {
        h = ref2[path];
        used[h] = true;
      }
    }
    unused = (function() {
      var results;
      results = [];
      for (h in this.index.blobs) {
        if (!used[h]) {
          results.push(h);
        }
      }
      return results;
    }).call(this);
    funk = (function(_this) {
      return function() {
        if (unused.length === 0) {
          return callback();
        }
        h = unused.shift();
        delete _this.index.blobs[h];
        return _this.store()["delete"](_this.blobPath(h), funk);
      };
    })(this);
    return funk();
  };

  VersionControl.prototype.find = function(id) {
    var j, len, ref, v;
    ref = this.index.versions;
    for (j = 0, len = ref.length; j < len; j++) {
      v = ref[j];
      if (v.id === id) {
        return v;
      }
    }
    return null;
  };

  VersionControl.prototype.list = function(session, data) {
    return this.run((function(_this) {
      return function(done) {
        return _this.loadIndex(function() {
          session.send({
            name: "version_list",
            data: _this.listing(),
            request_id: data.request_id
          });
          return done();
        });
      };
    })(this));
  };

  VersionControl.prototype.status = function(session, data) {
    return this.run((function(_this) {
      return function(done) {
        return _this.loadIndex(function() {
          return _this.snapshot((function(manifest) {
            var at, j, latest, ref, send, sig, v;
            sig = _this.signature(manifest);
            latest = _this.index.versions[_this.index.versions.length - 1];
            at = null;
            ref = _this.index.versions;
            for (j = ref.length - 1; j >= 0; j += -1) {
              v = ref[j];
              if (v.sig === sig) {
                at = v.id;
                break;
              }
            }
            send = function(changes) {
              return _this.saveIndex(function() {
                session.send({
                  name: "version_status",
                  latest: latest != null ? latest.id : null,
                  at: at,
                  dirty: at == null,
                  changes: changes,
                  request_id: data.request_id
                });
                return done();
              });
            };
            if ((latest != null) && (at == null)) {
              return _this.changes(latest.files, manifest.files, send);
            } else {
              return send({
                added: [],
                changed: [],
                removed: [],
                plus: 0,
                minus: 0
              });
            }
          }), false);
        });
      };
    })(this));
  };

  VersionControl.prototype.save = function(session, data) {
    return this.run((function(_this) {
      return function(done) {
        return _this.loadIndex(function() {
          return _this.addVersion({
            name: data.version_name,
            note: data.note,
            auto: data.auto === true,
            force: data.force === true,
            author: session.user.nick
          }, function(res) {
            session.send({
              name: "version_save",
              version: res.version,
              unchanged: res.unchanged || false,
              data: _this.listing(),
              request_id: data.request_id
            });
            return done();
          });
        });
      };
    })(this));
  };

  VersionControl.prototype.update = function(session, data) {
    return this.run((function(_this) {
      return function(done) {
        return _this.loadIndex(function() {
          var v;
          v = _this.find(data.id);
          if (v != null) {
            if (data.version_name != null) {
              v.name = data.version_name.toString().substring(0, 80);
            }
            if (data.note != null) {
              v.note = data.note.toString().substring(0, 2000);
            }
            if (data.star != null) {
              v.star = data.star === true;
            }
            if (v.star) {
              v.auto = false;
            }
          }
          if ((data.settings != null) && typeof data.settings.auto === "number") {
            _this.index.settings.auto = Math.max(0, Math.min(240, data.settings.auto));
          }
          return _this.saveIndex(function() {
            session.send({
              name: "version_update",
              data: _this.listing(),
              request_id: data.request_id
            });
            return done();
          });
        });
      };
    })(this));
  };

  VersionControl.prototype["delete"] = function(session, data) {
    return this.run((function(_this) {
      return function(done) {
        return _this.loadIndex(function() {
          var v;
          _this.index.versions = (function() {
            var j, len, ref, results;
            ref = this.index.versions;
            results = [];
            for (j = 0, len = ref.length; j < len; j++) {
              v = ref[j];
              if (v.id !== data.id) {
                results.push(v);
              }
            }
            return results;
          }).call(_this);
          return _this.collect(function() {
            return _this.saveIndex(function() {
              session.send({
                name: "version_delete",
                data: _this.listing(),
                request_id: data.request_id
              });
              return done();
            });
          });
        });
      };
    })(this));
  };

  VersionControl.prototype.compare = function(session, data) {
    return this.run((function(_this) {
      return function(done) {
        return _this.loadIndex(function() {
          var v;
          v = _this.find(data.id);
          if (v == null) {
            session.sendError("no such version", data.request_id);
            return done();
          }
          return _this.snapshot((function(manifest) {
            return _this.changes(manifest.files, v.files, function(changes) {
              var files, j, l, len, len1, len2, m, path, ref, ref1, ref2;
              files = [];
              ref = changes.added;
              for (j = 0, len = ref.length; j < len; j++) {
                path = ref[j];
                files.push({
                  path: path,
                  status: "only_in_version",
                  text: TEXT.test(path),
                  size: v.files[path].s
                });
              }
              ref1 = changes.changed;
              for (l = 0, len1 = ref1.length; l < len1; l++) {
                path = ref1[l];
                files.push({
                  path: path,
                  status: "changed",
                  text: TEXT.test(path),
                  size: v.files[path].s,
                  now: manifest.files[path].s
                });
              }
              ref2 = changes.removed;
              for (m = 0, len2 = ref2.length; m < len2; m++) {
                path = ref2[m];
                files.push({
                  path: path,
                  status: "only_now",
                  text: TEXT.test(path),
                  now: manifest.files[path].s
                });
              }
              files.sort(function(a, b) {
                if (a.path < b.path) {
                  return -1;
                } else if (a.path > b.path) {
                  return 1;
                } else {
                  return 0;
                }
              });
              return _this.saveIndex(function() {
                session.send({
                  name: "version_compare",
                  version: _this.summary(v),
                  files: files,
                  request_id: data.request_id
                });
                return done();
              });
            });
          }), false);
        });
      };
    })(this));
  };

  VersionControl.prototype.readFile = function(session, data) {
    return this.run((function(_this) {
      return function(done) {
        return _this.loadIndex(function() {
          var f, text, v;
          v = _this.find(data.id);
          f = v != null ? v.files[data.file] : null;
          if (f == null) {
            session.send({
              name: "version_read_file",
              content: null,
              request_id: data.request_id
            });
            return done();
          }
          text = TEXT.test(data.file);
          return _this.store().read(_this.blobPath(f.h), (text ? "text" : "base64"), function(content) {
            session.send({
              name: "version_read_file",
              content: content,
              text: text,
              request_id: data.request_id
            });
            return done();
          });
        });
      };
    })(this));
  };

  VersionControl.prototype.restore = function(session, data) {
    return this.run((function(_this) {
      return function(done) {
        return _this.loadIndex(function() {
          var label, only, target;
          target = _this.find(data.id);
          if (target == null) {
            session.sendError("no such version", data.request_id);
            return done();
          }
          only = Array.isArray(data.files) && data.files.length > 0 ? data.files : null;
          label = (only != null) && only.length === 1 ? only[0] : "v" + target.id + " " + target.name;
          return _this.addVersion({
            name: ("Before going to " + label).substring(0, 80),
            auto: true,
            kind: "backup",
            author: session.user.nick
          }, function(backup) {
            var current;
            current = _this.find(backup.version.id).files;
            return _this.apply(target, current, only, session, function(counts) {
              _this.project.touch();
              return _this.saveIndex(function() {
                session.send({
                  name: "version_restore",
                  written: counts.written,
                  deleted: counts.deleted,
                  backup: backup.unchanged ? null : backup.version,
                  data: _this.listing(),
                  request_id: data.request_id
                });
                return done();
              });
            });
          });
        });
      };
    })(this));
  };

  VersionControl.prototype.apply = function(target, current, only, session, callback) {
    var counts, f, funk, manager, ops, path, ref, thumbFor, wanted;
    manager = this.project.manager;
    ops = [];
    wanted = function(path) {
      return (only == null) || only.indexOf(path) >= 0;
    };
    ref = target.files;
    for (path in ref) {
      f = ref[path];
      if (wanted(path)) {
        if ((current[path] == null) || current[path].h !== f.h) {
          ops.push({
            op: "write",
            path: path,
            f: f
          });
        }
      }
    }
    for (path in current) {
      f = current[path];
      if (wanted(path)) {
        if (target.files[path] == null) {
          ops.push({
            op: "delete",
            path: path
          });
        }
      }
    }
    thumbFor = function(path) {
      var parts, ref1;
      parts = path.split("/");
      if ((ref1 = parts[0]) !== "sounds" && ref1 !== "music" && ref1 !== "assets") {
        return null;
      }
      return parts[0] + "_th/" + (parts[1].split(".")[0]) + ".png";
    };
    counts = {
      written: 0,
      deleted: 0
    };
    funk = (function(_this) {
      return function() {
        var file, op, th;
        if (ops.length === 0) {
          return callback(counts);
        }
        op = ops.shift();
        file = (_this.root()) + "/" + op.path;
        th = thumbFor(op.path);
        if (op.op === "write") {
          return _this.store().read(_this.blobPath(op.f.h), "binary", function(content) {
            if (content == null) {
              return funk();
            }
            return _this.store().write(file, content, function() {
              var h, ref1, text, version;
              version = (manager.getFileVersion(op.path) || 0) + 1;
              manager.setFileVersion(op.path, version);
              manager.setFileSize(op.path, content.length);
              manager.setFileProperties(op.path, op.f.p || {});
              counts.written++;
              text = TEXT.test(op.path) ? content.toString("utf8") : void 0;
              manager.propagateFileChange(null, op.path, version, text, op.f.p || {});
              h = th != null ? (ref1 = target.thumbs) != null ? ref1[th] : void 0 : null;
              if (h != null) {
                return _this.store().read(_this.blobPath(h), "binary", function(tc) {
                  if (tc != null) {
                    return _this.store().write((_this.root()) + "/" + th, tc, funk);
                  } else {
                    return funk();
                  }
                });
              } else {
                return funk();
              }
            });
          });
        } else {
          return _this.store()["delete"](file, function() {
            _this.project.deleteFileInfo(op.path);
            counts.deleted++;
            manager.propagateFileDeleted(null, op.path);
            if (th != null) {
              return _this.store()["delete"]((_this.root()) + "/" + th, funk);
            } else {
              return funk();
            }
          });
        }
      };
    })(this);
    return funk();
  };

  return VersionControl;

})();

module.exports = this.VersionControl;
