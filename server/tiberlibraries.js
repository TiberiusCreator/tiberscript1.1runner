"use strict";

const fs = require("fs");
const path = require("path");

const NAME = /^[A-Za-z][A-Za-z0-9_]{1,31}$/;
const MAX = 1000000;

class TiberLibraries {
  constructor(folder) {
    this.folder = folder;
  }

  dir(userId) {
    return path.join(this.folder, String(userId | 0), "tiber_libraries");
  }

  list(userId, withSource, callback) {
    const dir = this.dir(userId);
    fs.readdir(dir, (err, files) => {
      if (err || !files) return callback([]);
      const out = [];
      for (const f of files) {
        if (!/\.json$/.test(f)) continue;
        try {
          const lib = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
          const item = { name: lib.name, version: lib.version, project: lib.project, file: lib.file, updated: lib.updated, exports: exportsOf(lib.source), size: lib.source.length };
          if (withSource) item.source = lib.source;
          out.push(item);
        } catch (e) { }
      }
      out.sort((a, b) => (b.updated || 0) - (a.updated || 0));
      callback(out);
    });
  }

  save(userId, name, source, project, file, callback) {
    if (!NAME.test(String(name))) return callback({ error: "A library's name is letters, digits and _ (it starts with a letter): " + name });
    if (typeof source !== "string" || source.length > MAX) return callback({ error: "A library is at most a megabyte of text" });
    const dir = this.dir(userId);
    const file_ = path.join(dir, name + ".json");
    fs.mkdir(dir, { recursive: true }, () => {
      let version = 1;
      try { version = (JSON.parse(fs.readFileSync(file_, "utf8")).version | 0) + 1; } catch (e) { }
      const lib = { name, version, project, file, updated: Date.now(), source };
      fs.writeFile(file_, JSON.stringify(lib), (err) => callback(err ? { error: "The library could not be kept: " + err.message } : { name, version, exports: exportsOf(source) }));
    });
  }

  remove(userId, name, callback) {
    if (!NAME.test(String(name))) return callback({ error: "no such library" });
    fs.unlink(path.join(this.dir(userId), name + ".json"), (err) => callback(err ? { error: "no such library" } : { removed: name }));
  }
}

function exportsOf(source) {
  const out = [];
  const re = /^\s*export\s+(?:const\s+)?([A-Za-z_]\w*)/gm;
  let m;
  while ((m = re.exec(String(source)))) if (out.indexOf(m[1]) < 0) out.push(m[1]);
  return out;
}

module.exports = { TiberLibraries, exportsOf, NAME };

