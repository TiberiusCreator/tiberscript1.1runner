var JSZip, childProcess, fs, http, https, path;

fs = require("fs");

path = require("path");

http = require("http");

https = require("https");

childProcess = require("child_process");

JSZip = require("jszip");

this.LocalBuilder = (function() {
  LocalBuilder.prototype.ELECTRON_TARGETS = {
    windows: {
      platform: "win32",
      arch: "x64",
      binary: "electron.exe",
      suffix: "windows"
    },
    linux: {
      platform: "linux",
      arch: "x64",
      binary: "electron",
      suffix: "linux"
    },
    raspbian: {
      platform: "linux",
      arch: "arm64",
      binary: "electron",
      suffix: "raspberry-pi"
    },
    macos: {
      platform: "darwin",
      arch: "arm64",
      binary: "Electron.app",
      suffix: "macos"
    }
  };

  function LocalBuilder(server) {
    var dir, l, len, ref;
    this.server = server;
    this.root = path.join(__dirname, "local");
    this.cache = path.join(this.root, "cache");
    this.work = path.join(this.root, "work");
    this.out = path.join(this.root, "out");
    ref = [this.root, this.cache, this.work, this.out];
    for (l = 0, len = ref.length; l < len; l++) {
      dir = ref[l];
      fs.mkdirSync(dir, {
        recursive: true
      });
    }
    this.electron_version = this.server.config["electron_version"] || null;
    this.downloads = {};
    this.swift = process.platform === "darwin" && this.which("xcrun");
    this.android = this.findAndroid();
    this.csharp = this.findCSharp();
  }

  LocalBuilder.prototype.supports = function(target) {
    if (target === "macoslite") {
      return !!this.swift;
    }
    if (target === "windowslite") {
      return (this.csharp != null) || fs.existsSync(path.join(__dirname, "player", "windows-player.exe"));
    }
    if (target === "macos") {
      return process.platform === "darwin";
    }
    if (target === "android") {
      return this.android != null;
    }
    return this.ELECTRON_TARGETS[target] != null;
  };

  LocalBuilder.prototype.findAndroid = function() {
    var exe, home, j, java, javas, l, len, len1, m, platforms, s, sdk, sdks, tools, version;
    home = process.env.HOME || process.env.USERPROFILE || "";
    sdks = [process.env.ANDROID_HOME, process.env.ANDROID_SDK_ROOT, path.join(home, "Library", "Android", "sdk"), path.join(home, "Android", "Sdk")];
    if (process.env.LOCALAPPDATA != null) {
      sdks.push(path.join(process.env.LOCALAPPDATA, "Android", "Sdk"));
    }
    sdk = null;
    for (l = 0, len = sdks.length; l < len; l++) {
      s = sdks[l];
      if ((s != null) && fs.existsSync(path.join(s, "build-tools")) && fs.existsSync(path.join(s, "platforms"))) {
        sdk = s;
        break;
      }
    }
    if (sdk == null) {
      return null;
    }
    version = function(a, b) {
      var d, i, m, pa, pb, ref;
      pa = a.replace(/^android-/, "").split(/[.-]/).map(function(x) {
        return parseInt(x) || 0;
      });
      pb = b.replace(/^android-/, "").split(/[.-]/).map(function(x) {
        return parseInt(x) || 0;
      });
      for (i = m = 0, ref = Math.max(pa.length, pb.length); 0 <= ref ? m < ref : m > ref; i = 0 <= ref ? ++m : --m) {
        d = (pa[i] || 0) - (pb[i] || 0);
        if (d !== 0) {
          return d;
        }
      }
      return 0;
    };
    tools = fs.readdirSync(path.join(sdk, "build-tools")).filter((function(_this) {
      return function(d) {
        return fs.existsSync(path.join(sdk, "build-tools", d, "aapt2"));
      };
    })(this)).sort(version);
    platforms = fs.readdirSync(path.join(sdk, "platforms")).filter((function(_this) {
      return function(d) {
        return fs.existsSync(path.join(sdk, "platforms", d, "android.jar"));
      };
    })(this)).sort(version);
    if (tools.length === 0 || platforms.length === 0) {
      return null;
    }
    javas = [process.env.JAVA_HOME, "/Applications/Android Studio.app/Contents/jbr/Contents/Home", "/opt/android-studio/jbr", path.join(home, "android-studio", "jbr")];
    if (process.env.ProgramFiles != null) {
      javas.push(path.join(process.env.ProgramFiles, "Android", "Android Studio", "jbr"));
    }
    java = null;
    exe = process.platform === "win32" ? ".exe" : "";
    for (m = 0, len1 = javas.length; m < len1; m++) {
      j = javas[m];
      if ((j != null) && fs.existsSync(path.join(j, "bin", "javac" + exe))) {
        java = j;
        break;
      }
    }
    if (java == null) {
      return null;
    }
    return {
      tools: path.join(sdk, "build-tools", tools[tools.length - 1]),
      jar: path.join(sdk, "platforms", platforms[platforms.length - 1], "android.jar"),
      java: java,
      exe: exe
    };
  };

  LocalBuilder.prototype.findCSharp = function() {
    var exe, l, len, refs, root, roots, sdks;
    refs = path.join(this.cache, "netfx48");
    if (!fs.existsSync(path.join(refs, "mscorlib.dll"))) {
      return null;
    }
    roots = [process.env.DOTNET_ROOT, "/usr/local/share/dotnet", "/opt/homebrew/share/dotnet", "/usr/share/dotnet", "/usr/lib/dotnet"];
    if (process.env.ProgramFiles != null) {
      roots.push(path.join(process.env.ProgramFiles, "dotnet"));
    }
    exe = process.platform === "win32" ? "dotnet.exe" : "dotnet";
    for (l = 0, len = roots.length; l < len; l++) {
      root = roots[l];
      if (!((root != null) && fs.existsSync(path.join(root, exe)) && fs.existsSync(path.join(root, "sdk")))) {
        continue;
      }
      sdks = fs.readdirSync(path.join(root, "sdk")).filter(function(d) {
        return fs.existsSync(path.join(root, "sdk", d, "Roslyn", "bincore", "csc.dll"));
      }).sort();
      if (sdks.length > 0) {
        return {
          dotnet: path.join(root, exe),
          csc: path.join(root, "sdk", sdks[sdks.length - 1], "Roslyn", "bincore", "csc.dll"),
          refs: refs
        };
      }
    }
    return null;
  };

  LocalBuilder.prototype.isActive = function() {
    return true;
  };

  LocalBuilder.prototype.which = function(cmd) {
    var err;
    try {
      childProcess.execFileSync("/usr/bin/which", [cmd], {
        stdio: "ignore"
      });
      return true;
    } catch (error) {
      err = error;
      return false;
    }
  };

  LocalBuilder.prototype.run = function(build) {
    build.builder = this;
    build.local = true;
    build.status = "building";
    build.progress = 1;
    build.status_text = this.busy ? "Waiting" : "Exporting";
    return this.queue = (this.queue || Promise.resolve()).then((function(_this) {
      return function() {
        return _this.runNow(build);
      };
    })(this));
  };

  LocalBuilder.prototype.runNow = function(build) {
    var project, step;
    this.busy = true;
    build.status_text = "Exporting";
    project = build.project;
    step = (function(_this) {
      return function(text, progress) {
        build.status_text = text;
        return build.progress = progress;
      };
    })(this);
    return this.exportHTML(project).then((function(_this) {
      return function(zip) {
        step("Packing", 20);
        if (build.target === "macoslite") {
          return _this.buildMacOS(project, zip, step);
        } else if (build.target === "windowslite") {
          return _this.buildWindowsLite(project, zip, step);
        } else if (build.target === "macos") {
          return _this.buildElectronMac(project, zip, step);
        } else if (build.target === "android") {
          return _this.buildAndroid(project, zip, step);
        } else {
          return _this.buildElectron(project, zip, build.target, step);
        }
      };
    })(this)).then((function(_this) {
      return function(file) {
        var stat;
        stat = fs.statSync(file);
        build.file_info = {
          file: path.basename(file),
          path: file,
          length: stat.size
        };
        build.status = "done";
        build.status_text = "Download";
        return build.progress = 100;
      };
    })(this))["catch"]((function(_this) {
      return function(err) {
        console.error(err);
        build.status = "error";
        build.error = (err && err.message) || String(err);
        build.status_text = "Error";
        return build.progress = 0;
      };
    })(this)).then((function(_this) {
      return function() {
        return _this.busy = false;
      };
    })(this));
  };

  LocalBuilder.prototype.exportHTML = function(project) {
    var loc;
    loc = "/" + project.owner.nick + "/" + project.slug + "/";
    if (!project["public"]) {
      loc += project.code + "/";
    }
    return this.fetch("http://127.0.0.1:" + this.server.PORT + loc + "publish/html/").then((function(_this) {
      return function(buffer) {
        return JSZip.loadAsync(buffer);
      };
    })(this));
  };

  LocalBuilder.prototype.fetch = function(url, onProgress, redirects) {
    if (redirects == null) {
      redirects = 0;
    }
    return new Promise((function(_this) {
      return function(resolve, reject) {
        var lib, req;
        lib = url.startsWith("https:") ? https : http;
        req = lib.get(url, {
          headers: {
            "User-Agent": "microStudio-builder"
          }
        }, function(res) {
          var chunks, got, total;
          if (res.statusCode >= 300 && res.statusCode < 400 && (res.headers.location != null) && redirects < 8) {
            res.resume();
            resolve(_this.fetch(new URL(res.headers.location, url).toString(), onProgress, redirects + 1));
            return;
          }
          if (res.statusCode !== 200) {
            res.resume();
            reject(new Error(url + " answered " + res.statusCode));
            return;
          }
          total = parseInt(res.headers["content-length"] || "0", 10);
          chunks = [];
          got = 0;
          res.on("data", function(c) {
            chunks.push(c);
            got += c.length;
            if ((onProgress != null) && total > 0) {
              return onProgress(got, total);
            }
          });
          res.on("end", function() {
            return resolve(Buffer.concat(chunks));
          });
          return res.on("error", reject);
        });
        return req.on("error", reject);
      };
    })(this));
  };

  LocalBuilder.prototype.exec = function(cmd, args, options) {
    if (options == null) {
      options = {};
    }
    return new Promise((function(_this) {
      return function(resolve, reject) {
        return childProcess.execFile(cmd, args, options, function(err, stdout, stderr) {
          if (err != null) {
            return reject(new Error((path.basename(cmd)) + " failed: " + ((stderr || err.message).toString().trim().split("\n").slice(-3).join(" "))));
          } else {
            return resolve(stdout);
          }
        });
      };
    })(this));
  };

  LocalBuilder.prototype.safeName = function(project) {
    var name;
    name = (project.title || project.slug).replace(/[\\\/:*?"<>|\x00-\x1f]/g, "").replace(/^[\s.]+|[\s.]+$/g, "").slice(0, 80);
    if (name.length > 0) {
      return name;
    } else {
      return project.slug;
    }
  };

  LocalBuilder.prototype.writeZipTo = function(zip, dir) {
    var chain, entries, entry, fn, l, len, ref, relative, root;
    root = path.resolve(dir);
    entries = [];
    zip.forEach(function(relative, entry) {
      return entries.push([relative, entry]);
    });
    chain = Promise.resolve();
    fn = (function(_this) {
      return function(relative, entry) {
        var target;
        target = path.resolve(root, relative);
        if (target !== root && !target.startsWith(root + path.sep)) {
          return;
        }
        return chain = chain.then(function() {
          if (entry.dir) {
            fs.mkdirSync(target, {
              recursive: true
            });
            return;
          }
          return entry.async("nodebuffer").then(function(data) {
            var mode;
            fs.mkdirSync(path.dirname(target), {
              recursive: true
            });
            fs.writeFileSync(target, data);
            mode = entry.unixPermissions;
            if (typeof mode === "number" && (mode & 0x49)) {
              return fs.chmodSync(target, mode & 0x1ff);
            }
          });
        });
      };
    })(this);
    for (l = 0, len = entries.length; l < len; l++) {
      ref = entries[l], relative = ref[0], entry = ref[1];
      fn(relative, entry);
    }
    return chain;
  };

  LocalBuilder.prototype.listFiles = function(dir, base, out) {
    var full, l, len, name, ref, stat;
    if (base == null) {
      base = dir;
    }
    if (out == null) {
      out = [];
    }
    ref = fs.readdirSync(dir);
    for (l = 0, len = ref.length; l < len; l++) {
      name = ref[l];
      full = path.join(dir, name);
      stat = fs.lstatSync(full);
      if (stat.isDirectory()) {
        this.listFiles(full, base, out);
      } else if (stat.isFile()) {
        out.push([path.relative(base, full).split(path.sep).join("/"), full, stat.mode & 0x1ff]);
      }
    }
    return out;
  };

  LocalBuilder.prototype.macPlayer = function() {
    var arm, binary, intel, source;
    source = path.join(__dirname, "player", "macos.swift");
    binary = path.join(this.cache, "macos-player");
    if (fs.existsSync(binary) && fs.statSync(binary).mtimeMs > fs.statSync(source).mtimeMs) {
      return Promise.resolve(binary);
    }
    arm = binary + "-arm64";
    intel = binary + "-x86_64";
    return this.exec("xcrun", ["swiftc", "-O", "-target", "arm64-apple-macos13", source, "-o", arm]).then((function(_this) {
      return function() {
        return _this.exec("xcrun", ["swiftc", "-O", "-target", "x86_64-apple-macos13", source, "-o", intel]).then(function() {
          return _this.exec("xcrun", ["lipo", "-create", arm, intel, "-output", binary]);
        }, function() {
          return fs.copyFileSync(arm, binary);
        });
      };
    })(this)).then((function(_this) {
      return function() {
        return binary;
      };
    })(this));
  };

  LocalBuilder.prototype.buildMacOS = function(project, zip, step) {
    var app, contents, dir, name, output, resources;
    name = this.safeName(project);
    dir = path.join(this.work, project.id + "-macos");
    fs.rmSync(dir, {
      recursive: true,
      force: true
    });
    app = path.join(dir, name + ".app");
    contents = path.join(app, "Contents");
    resources = path.join(contents, "Resources");
    fs.mkdirSync(path.join(contents, "MacOS"), {
      recursive: true
    });
    fs.mkdirSync(path.join(resources, "game"), {
      recursive: true
    });
    output = path.join(this.out, project.slug + "-macos-small.zip");
    step("Compiling the player", 30);
    return this.macPlayer().then((function(_this) {
      return function(binary) {
        fs.copyFileSync(binary, path.join(contents, "MacOS", "game"));
        fs.chmodSync(path.join(contents, "MacOS", "game"), 0x1ed);
        step("Copying the game", 50);
        return _this.writeZipTo(zip, path.join(resources, "game"));
      };
    })(this)).then((function(_this) {
      return function() {
        fs.writeFileSync(path.join(contents, "Info.plist"), _this.infoPlist(project, name));
        step("Making the icon", 65);
        return _this.macIcon(path.join(resources, "game", "icon1024.png"), resources)["catch"](function(err) {
          return console.info("no icon: " + err.message);
        });
      };
    })(this)).then((function(_this) {
      return function() {
        step("Signing", 80);
        return _this.exec("codesign", ["--force", "--deep", "--sign", "-", app]);
      };
    })(this)).then((function(_this) {
      return function() {
        step("Zipping", 90);
        fs.rmSync(output, {
          force: true
        });
        return _this.exec("ditto", ["-c", "-k", "--sequesterRsrc", "--keepParent", app, output]);
      };
    })(this)).then((function(_this) {
      return function() {
        fs.rmSync(dir, {
          recursive: true,
          force: true
        });
        return output;
      };
    })(this));
  };

  LocalBuilder.prototype.infoPlist = function(project, name) {
    var esc, id;
    esc = function(s) {
      return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    };
    id = ("dev.microstudio." + project.owner.nick + "." + project.slug).toLowerCase().replace(/[^a-z0-9.\-]/g, "-");
    return "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<!DOCTYPE plist PUBLIC \"-//Apple//DTD PLIST 1.0//EN\" \"http://www.apple.com/DTDs/PropertyList-1.0.dtd\">\n<plist version=\"1.0\">\n<dict>\n  <key>CFBundleName</key><string>" + (esc(name)) + "</string>\n  <key>CFBundleDisplayName</key><string>" + (esc(name)) + "</string>\n  <key>CFBundleIdentifier</key><string>" + (esc(id)) + "</string>\n  <key>CFBundleExecutable</key><string>game</string>\n  <key>CFBundleIconFile</key><string>AppIcon</string>\n  <key>CFBundlePackageType</key><string>APPL</string>\n  <key>CFBundleShortVersionString</key><string>1.0</string>\n  <key>CFBundleVersion</key><string>" + (project.last_modified || 1) + "</string>\n  <key>LSMinimumSystemVersion</key><string>13.0</string>\n  <key>LSApplicationCategoryType</key><string>public.app-category.games</string>\n  <key>NSHighResolutionCapable</key><true/>\n</dict>\n</plist>";
  };

  LocalBuilder.prototype.macIcon = function(png, resources) {
    var chain, fn, l, label, len, ref, set, size, sizes;
    if (!fs.existsSync(png)) {
      return Promise.reject(new Error("no icon1024.png"));
    }
    set = path.join(resources, "AppIcon.iconset");
    fs.mkdirSync(set, {
      recursive: true
    });
    sizes = [[16, "16x16"], [32, "16x16@2x"], [32, "32x32"], [64, "32x32@2x"], [128, "128x128"], [256, "128x128@2x"], [256, "256x256"], [512, "256x256@2x"], [512, "512x512"], [1024, "512x512@2x"]];
    chain = Promise.resolve();
    fn = (function(_this) {
      return function(size, label) {
        return chain = chain.then(function() {
          return _this.exec("sips", ["-z", String(size), String(size), png, "--out", path.join(set, "icon_" + label + ".png")]);
        });
      };
    })(this);
    for (l = 0, len = sizes.length; l < len; l++) {
      ref = sizes[l], size = ref[0], label = ref[1];
      fn(size, label);
    }
    return chain.then((function(_this) {
      return function() {
        return _this.exec("iconutil", ["-c", "icns", set, "-o", path.join(resources, "AppIcon.icns")]);
      };
    })(this)).then((function(_this) {
      return function() {
        return fs.rmSync(set, {
          recursive: true,
          force: true
        });
      };
    })(this));
  };

  LocalBuilder.prototype.windowsIcon = function(png, target) {
    var Jimp;
    if (!fs.existsSync(png)) {
      return Promise.reject(new Error("no icon1024.png"));
    }
    Jimp = require(path.join(__dirname, "..", "jimpcompat.js"));
    return new Promise((function(_this) {
      return function(resolve, reject) {
        return Jimp.read(png, function(err, img) {
          var jobs, sizes;
          if (err) {
            return reject(err);
          }
          sizes = [256, 64, 48, 32, 16];
          jobs = sizes.map(function(size) {
            return new Promise(function(done, fail) {
              return img.clone().resize(size, size, Jimp.RESIZE_NEAREST_NEIGHBOR).getBuffer(Jimp.MIME_PNG, function(err, buffer) {
                if (err) {
                  return fail(err);
                } else {
                  return done(buffer);
                }
              });
            });
          });
          return Promise.all(jobs).then(function(pngs) {
            var buffer, entries, entry, header, i, l, len, offset;
            header = Buffer.alloc(6);
            header.writeUInt16LE(0, 0);
            header.writeUInt16LE(1, 2);
            header.writeUInt16LE(pngs.length, 4);
            offset = 6 + 16 * pngs.length;
            entries = [];
            for (i = l = 0, len = pngs.length; l < len; i = ++l) {
              buffer = pngs[i];
              entry = Buffer.alloc(16);
              entry.writeUInt8((sizes[i] >= 256 ? 0 : sizes[i]), 0);
              entry.writeUInt8((sizes[i] >= 256 ? 0 : sizes[i]), 1);
              entry.writeUInt16LE(1, 4);
              entry.writeUInt16LE(32, 6);
              entry.writeUInt32LE(buffer.length, 8);
              entry.writeUInt32LE(offset, 12);
              offset += buffer.length;
              entries.push(entry);
            }
            fs.writeFileSync(target, Buffer.concat([header].concat(entries, pngs)));
            return resolve(target);
          }, reject);
        });
      };
    })(this));
  };

  LocalBuilder.prototype.windowsLauncher = function(name) {
    var folder;
    folder = name.replace(/%/g, "%%");
    return ["@echo off", "setlocal", "set \"GAME=%~dp0game\\index.html\"", "set \"GAME=%GAME:\\=/%\"", "set \"DATA=%LOCALAPPDATA%\\microStudio games\\" + folder + "\\browser\"", "set \"EDGE=\"", "for %%e in (\"%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe\" \"%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe\" \"%LOCALAPPDATA%\\Microsoft\\Edge\\Application\\msedge.exe\") do if not defined EDGE if exist \"%%~e\" set \"EDGE=%%~e\"", "if not defined EDGE (", "  echo This game plays in Microsoft Edge, which was not found on this computer.", "  pause", "  exit /b 1", ")", "start \"\" \"%EDGE%\" --app=\"file:///%GAME%\" --user-data-dir=\"%DATA%\" --no-first-run --no-default-browser-check --autoplay-policy=no-user-gesture-required --window-size=1280,760", ""].join("\r\n");
  };

  LocalBuilder.prototype.windowsPlayer = function(work, name, icon) {
    var args, dll, l, len, prebuilt, ref, target;
    prebuilt = path.join(__dirname, "player", "windows-player.exe");
    target = path.join(work, name + ".exe");
    if (this.csharp == null) {
      fs.copyFileSync(prebuilt, target);
      return Promise.resolve(target);
    }
    args = ["-nologo", "-noconfig", "-nostdlib+", "-target:winexe", "-platform:anycpu", "-optimize+", "-langversion:7.3"];
    ref = ["mscorlib.dll", "System.dll", "System.Core.dll"];
    for (l = 0, len = ref.length; l < len; l++) {
      dll = ref[l];
      args.push("-r:" + path.join(this.csharp.refs, dll));
    }
    if ((icon != null) && fs.existsSync(icon)) {
      args.push("-win32icon:" + icon);
    }
    args.push("-out:" + target, path.join(__dirname, "player", "windows.cs"));
    return this.exec(this.csharp.dotnet, [this.csharp.csc].concat(args)).then((function(_this) {
      return function() {
        return target;
      };
    })(this), (function(_this) {
      return function(err) {
        console.info("the small Windows player was not compiled: " + err.message);
        fs.copyFileSync(prebuilt, target);
        return target;
      };
    })(this));
  };

  LocalBuilder.prototype.buildWindowsLite = function(project, gameZip, step) {
    var name, output, work;
    name = this.safeName(project);
    work = path.join(this.work, project.id + "-windowslite");
    output = path.join(this.out, project.slug + "-windows-small.zip");
    fs.rmSync(work, {
      recursive: true,
      force: true
    });
    fs.mkdirSync(work, {
      recursive: true
    });
    step("Copying the game", 35);
    return this.writeZipTo(gameZip, path.join(work, "game")).then((function(_this) {
      return function() {
        step("Making the icon", 50);
        return _this.windowsIcon(path.join(work, "game", "icon1024.png"), path.join(work, "game.ico"))["catch"](function(err) {
          console.info("no icon: " + err.message);
          return null;
        });
      };
    })(this)).then((function(_this) {
      return function(icon) {
        step("Compiling the player", 65);
        return _this.windowsPlayer(work, name, icon);
      };
    })(this)).then((function(_this) {
      return function(exe) {
        var full, l, len, out, ref, ref1, relative, top;
        step("Zipping", 85);
        out = new JSZip();
        top = out.folder(name);
        top.file(name + ".exe", fs.readFileSync(exe), {
          binary: true
        });
        ref = _this.listFiles(path.join(work, "game"));
        for (l = 0, len = ref.length; l < len; l++) {
          ref1 = ref[l], relative = ref1[0], full = ref1[1];
          top.file("game/" + relative, fs.createReadStream(full), {
            binary: true
          });
        }
        top.file("Play " + name + ".cmd", _this.windowsLauncher(name));
        top.file("README.txt", "Run " + name + ".exe to play " + name + ". Keep the folder named game next to it.\r\nIf Windows says it blocked " + name + ".exe (Smart App Control blocks programs it does not know yet), run Play " + name + ".cmd instead: it starts the same game with Windows' own programs.\r\nThe game plays in a Microsoft Edge app window, as Windows 10 and 11 have Edge built in. F11 switches full screen.\r\nSaves are kept in %LOCALAPPDATA%\\microStudio games\\" + name + ".\r\n");
        return new Promise(function(resolve, reject) {
          fs.rmSync(output, {
            force: true
          });
          return out.generateNodeStream({
            type: "nodebuffer",
            streamFiles: true,
            compression: "DEFLATE",
            compressionOptions: {
              level: 6
            }
          }).pipe(fs.createWriteStream(output)).on("finish", function() {
            return resolve(output);
          }).on("error", reject);
        });
      };
    })(this)).then((function(_this) {
      return function(file) {
        fs.rmSync(work, {
          recursive: true,
          force: true
        });
        return file;
      };
    })(this));
  };

  LocalBuilder.prototype.javaEnv = function() {
    var env;
    env = Object.assign({}, process.env);
    env.JAVA_HOME = this.android.java;
    env.PATH = path.join(this.android.java, "bin") + path.delimiter + (env.PATH || "");
    return env;
  };

  LocalBuilder.prototype.tool = function(name) {
    var ext, file, l, len, ref;
    file = path.join(this.android.tools, name);
    if (process.platform === "win32") {
      ref = [".exe", ".bat"];
      for (l = 0, len = ref.length; l < len; l++) {
        ext = ref[l];
        if (fs.existsSync(file + ext)) {
          return file + ext;
        }
      }
    }
    return file;
  };

  LocalBuilder.prototype.androidDex = function() {
    var classes, dex, env, out, source;
    source = path.join(__dirname, "player", "android", "dev", "microstudio", "player", "MainActivity.java");
    dex = path.join(this.cache, "android-player.dex");
    if (fs.existsSync(dex) && fs.statSync(dex).mtimeMs > fs.statSync(source).mtimeMs) {
      return Promise.resolve(dex);
    }
    classes = path.join(this.cache, "android-classes");
    out = path.join(this.cache, "android-dex");
    fs.rmSync(classes, {
      recursive: true,
      force: true
    });
    fs.rmSync(out, {
      recursive: true,
      force: true
    });
    fs.mkdirSync(classes, {
      recursive: true
    });
    fs.mkdirSync(out, {
      recursive: true
    });
    env = this.javaEnv();
    return this.exec(path.join(this.android.java, "bin", "javac" + this.android.exe), ["--release", "11", "-nowarn", "-Xlint:none", "-cp", this.android.jar, "-d", classes, source], {
      env: env
    }).then((function(_this) {
      return function() {
        var list, walk;
        list = [];
        walk = function(d) {
          var f, full, l, len, ref, results;
          ref = fs.readdirSync(d);
          results = [];
          for (l = 0, len = ref.length; l < len; l++) {
            f = ref[l];
            full = path.join(d, f);
            if (fs.statSync(full).isDirectory()) {
              results.push(walk(full));
            } else {
              if (f.endsWith(".class")) {
                results.push(list.push(full));
              } else {
                results.push(void 0);
              }
            }
          }
          return results;
        };
        walk(classes);
        return _this.exec(_this.tool("d8"), ["--release", "--min-api", "24", "--lib", _this.android.jar, "--output", out].concat(list), {
          env: env
        });
      };
    })(this)).then((function(_this) {
      return function() {
        fs.copyFileSync(path.join(out, "classes.dex"), dex);
        return dex;
      };
    })(this));
  };

  LocalBuilder.prototype.androidKey = function() {
    var key;
    key = path.join(this.root, "android-signing.keystore");
    if (fs.existsSync(key)) {
      return Promise.resolve(key);
    }
    return this.exec(path.join(this.android.java, "bin", "keytool" + this.android.exe), ["-genkeypair", "-keystore", key, "-alias", "microstudio", "-keyalg", "RSA", "-keysize", "2048", "-validity", "10000", "-storepass", "microstudio", "-keypass", "microstudio", "-dname", "CN=microStudio game, O=microStudio"], {
      env: this.javaEnv()
    }).then((function(_this) {
      return function() {
        return key;
      };
    })(this));
  };

  LocalBuilder.prototype.androidManifest = function(project, name, id) {
    var code, esc, orientation;
    esc = function(s) {
      return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    };
    orientation = (function() {
      switch (project.orientation) {
        case "landscape":
          return "sensorLandscape";
        case "portrait":
          return "sensorPortrait";
        default:
          return "unspecified";
      }
    })();
    code = Math.max(1, Math.floor((project.last_modified || Date.now()) / 60000) % 2000000000);
    return "<?xml version=\"1.0\" encoding=\"utf-8\"?>\n<manifest xmlns:android=\"http://schemas.android.com/apk/res/android\" package=\"" + id + "\" android:versionCode=\"" + code + "\" android:versionName=\"1.0\">\n  <uses-permission android:name=\"android.permission.INTERNET\" />\n  <uses-permission android:name=\"android.permission.VIBRATE\" />\n  <uses-feature android:name=\"android.hardware.touchscreen\" android:required=\"false\" />\n  <uses-feature android:name=\"android.hardware.gamepad\" android:required=\"false\" />\n  <application android:label=\"" + (esc(name)) + "\" android:icon=\"@mipmap/ic_launcher\" android:hardwareAccelerated=\"true\" android:isGame=\"true\" android:allowBackup=\"true\" android:theme=\"@android:style/Theme.Black.NoTitleBar.Fullscreen\">\n    <activity android:name=\"dev.microstudio.player.MainActivity\" android:exported=\"true\" android:launchMode=\"singleTask\" android:screenOrientation=\"" + orientation + "\" android:configChanges=\"orientation|screenSize|smallestScreenSize|screenLayout|keyboard|keyboardHidden|navigation|uiMode|density\">\n      <intent-filter>\n        <action android:name=\"android.intent.action.MAIN\" />\n        <category android:name=\"android.intent.category.LAUNCHER\" />\n      </intent-filter>\n    </activity>\n  </application>\n</manifest>";
  };

  LocalBuilder.prototype.buildAndroid = function(project, zip, step) {
    var assets, dir, env, id, name, output, res;
    name = this.safeName(project);
    id = ("dev.microstudio." + project.owner.nick + "." + project.slug).toLowerCase().replace(/[^a-z0-9.]/g, "_").split(".").map(function(p) {
      if (/^[a-z]/.test(p)) {
        return p;
      } else {
        return "g" + p;
      }
    }).join(".");
    dir = path.join(this.work, project.id + "-android");
    fs.rmSync(dir, {
      recursive: true,
      force: true
    });
    assets = path.join(dir, "assets", "game");
    res = path.join(dir, "res");
    fs.mkdirSync(assets, {
      recursive: true
    });
    output = path.join(this.out, project.slug + "-android.apk");
    env = this.javaEnv();
    step("Compiling the player", 25);
    return this.androidDex().then((function(_this) {
      return function() {
        step("Copying the game", 40);
        return _this.writeZipTo(zip, assets);
      };
    })(this)).then((function(_this) {
      return function() {
        var Jimp, icon;
        step("Making the icon", 50);
        Jimp = require(path.join(__dirname, "..", "jimpcompat.js"));
        icon = path.join(assets, "icon512.png");
        if (!fs.existsSync(icon)) {
          icon = path.join(assets, "icon1024.png");
        }
        return new Promise(function(resolve, reject) {
          return Jimp.read(icon, function(err, img) {
            var fn, folder, jobs, l, len, ref, ref1, size;
            if (err) {
              return reject(err);
            }
            jobs = [];
            ref = [["mdpi", 48], ["hdpi", 72], ["xhdpi", 96], ["xxhdpi", 144], ["xxxhdpi", 192]];
            fn = function(folder, size) {
              var target;
              target = path.join(res, "mipmap-" + folder, "ic_launcher.png");
              fs.mkdirSync(path.dirname(target), {
                recursive: true
              });
              return jobs.push(new Promise(function(done, fail) {
                return img.clone().resize(size, size, Jimp.RESIZE_BILINEAR).getBuffer(Jimp.MIME_PNG, function(err, buffer) {
                  if (err) {
                    return fail(err);
                  }
                  fs.writeFileSync(target, buffer);
                  return done();
                });
              }));
            };
            for (l = 0, len = ref.length; l < len; l++) {
              ref1 = ref[l], folder = ref1[0], size = ref1[1];
              fn(folder, size);
            }
            return Promise.all(jobs).then(resolve, reject);
          });
        });
      };
    })(this)).then((function(_this) {
      return function() {
        fs.writeFileSync(path.join(dir, "AndroidManifest.xml"), _this.androidManifest(project, name, id));
        step("Linking", 60);
        return _this.exec(_this.tool("aapt2"), ["compile", "--dir", res, "-o", path.join(dir, "res.zip")]);
      };
    })(this)).then((function(_this) {
      return function() {
        return _this.exec(_this.tool("aapt2"), ["link", "-o", path.join(dir, "unsigned.apk"), "-I", _this.android.jar, "--manifest", path.join(dir, "AndroidManifest.xml"), "-A", path.join(dir, "assets"), "--min-sdk-version", "24", "--target-sdk-version", "35", "-0", "wav", "-0", "mp3", "-0", "ogg", "-0", "m4a", "-0", "png", "-0", "jpg", "-0", "glb", path.join(dir, "res.zip")]);
      };
    })(this)).then((function(_this) {
      return function() {
        step("Adding the code", 72);
        fs.copyFileSync(path.join(_this.cache, "android-player.dex"), path.join(dir, "classes.dex"));
        fs.copyFileSync(path.join(dir, "unsigned.apk"), path.join(dir, "with-code.apk"));
        return _this.exec(_this.tool("aapt"), ["add", "with-code.apk", "classes.dex"], {
          cwd: dir
        });
      };
    })(this)).then((function(_this) {
      return function() {
        step("Aligning", 80);
        return _this.exec(_this.tool("zipalign"), ["-f", "-p", "4", path.join(dir, "with-code.apk"), path.join(dir, "aligned.apk")]);
      };
    })(this)).then((function(_this) {
      return function() {
        step("Signing", 90);
        return _this.androidKey();
      };
    })(this)).then((function(_this) {
      return function(key) {
        fs.rmSync(output, {
          force: true
        });
        return _this.exec(_this.tool("apksigner"), ["sign", "--ks", key, "--ks-pass", "pass:microstudio", "--key-pass", "pass:microstudio", "--out", output, path.join(dir, "aligned.apk")], {
          env: env
        });
      };
    })(this)).then((function(_this) {
      return function() {
        fs.rmSync(dir, {
          recursive: true,
          force: true
        });
        return output;
      };
    })(this));
  };

  LocalBuilder.prototype.electronVersion = function() {
    if (this.electron_version != null) {
      return Promise.resolve(this.electron_version);
    }
    return this.fetch("https://api.github.com/repos/electron/electron/releases/latest").then((function(_this) {
      return function(data) {
        return _this.electron_version = JSON.parse(data.toString()).tag_name.replace(/^v/, "");
      };
    })(this));
  };

  LocalBuilder.prototype.electronZip = function(target, step) {
    var t;
    t = this.ELECTRON_TARGETS[target];
    return this.electronVersion().then((function(_this) {
      return function(version) {
        var file, key, name, url;
        name = "electron-v" + version + "-" + t.platform + "-" + t.arch + ".zip";
        file = path.join(_this.cache, name);
        if (fs.existsSync(file)) {
          return file;
        }
        key = name;
        if (_this.downloads[key] == null) {
          url = "https://github.com/electron/electron/releases/download/v" + version + "/" + name;
          _this.downloads[key] = _this.fetch(url, function(got, total) {
            return step("Downloading Electron " + (Math.round(got / total * 100)) + "%", 20 + Math.round(got / total * 40));
          }).then(function(buffer) {
            fs.writeFileSync(file + ".part", buffer);
            fs.renameSync(file + ".part", file);
            delete _this.downloads[key];
            return file;
          }, function(err) {
            delete _this.downloads[key];
            throw err;
          });
        }
        return _this.downloads[key];
      };
    })(this));
  };

  LocalBuilder.prototype.electronDir = function(target, step) {
    return this.electronZip(target, step).then((function(_this) {
      return function(file) {
        var dir, unpack;
        dir = file.replace(/\.zip$/, "");
        if (fs.existsSync(path.join(dir, ".complete"))) {
          return dir;
        }
        step("Unpacking Electron", 62);
        fs.rmSync(dir, {
          recursive: true,
          force: true
        });
        fs.mkdirSync(dir, {
          recursive: true
        });
        unpack = process.platform === "win32" ? _this.exec("tar", ["-xf", file, "-C", dir]) : _this.exec("unzip", ["-q", "-o", file, "-d", dir]);
        return unpack["catch"](function() {
          fs.rmSync(dir, {
            recursive: true,
            force: true
          });
          return JSZip.loadAsync(fs.readFileSync(file)).then(function(zip) {
            return _this.writeZipTo(zip, dir);
          });
        }).then(function() {
          fs.writeFileSync(path.join(dir, ".complete"), "");
          return dir;
        });
      };
    })(this));
  };

  LocalBuilder.prototype.platformConfig = function(project) {
    var k, l, len, out, p, ref, ref1;
    p = (ref = project.properties) != null ? ref.platform : void 0;
    if ((p == null) || typeof p !== "object") {
      return {};
    }
    out = {};
    if ((p.steamAppId != null) && /[0-9]/.test(String(p.steamAppId))) {
      out.steamAppId = String(p.steamAppId).replace(/[^0-9]/g, "");
    }
    if ((p.epic != null) && typeof p.epic === "object" && p.epic.productId) {
      out.epic = {};
      ref1 = ["productId", "sandboxId", "deploymentId", "clientId", "clientSecret"];
      for (l = 0, len = ref1.length; l < len; l++) {
        k = ref1[l];
        if (p.epic[k] != null) {
          out.epic[k] = String(p.epic[k]);
        }
      }
    }
    return out;
  };

  LocalBuilder.prototype.electronPackage = function(project, name) {
    var config, pack;
    pack = {
      name: project.slug.toLowerCase(),
      productName: name,
      version: "1.0.0",
      main: "main.js"
    };
    config = this.platformConfig(project);
    if (Object.keys(config).length > 0) {
      pack.platform = config;
    }
    return pack;
  };

  LocalBuilder.prototype.platformFiles = function(project) {
    var bridge, config, dir, files, full, l, len, ref, ref1, relative, sdk;
    config = this.platformConfig(project);
    files = [];
    sdk = path.join(this.root, "sdk");
    if (config.steamAppId) {
      dir = path.join(sdk, "steamworks.js");
      if (fs.existsSync(dir)) {
        ref = this.listFiles(dir);
        for (l = 0, len = ref.length; l < len; l++) {
          ref1 = ref[l], relative = ref1[0], full = ref1[1];
          files.push(["node_modules/steamworks.js/" + relative, full]);
        }
      }
    }
    if (config.epic != null) {
      bridge = path.join(sdk, "eos-bridge.js");
      if (fs.existsSync(bridge)) {
        files.push(["eos-bridge.js", bridge]);
      }
    }
    return files;
  };

  LocalBuilder.prototype.buildElectron = function(project, gameZip, target, step) {
    var electronDir, exe, name, output, t, work;
    t = this.ELECTRON_TARGETS[target];
    name = this.safeName(project);
    exe = project.slug;
    output = path.join(this.out, project.slug + "-" + t.suffix + ".zip");
    work = path.join(this.work, project.id + "-" + target);
    step("Getting Electron", 20);
    electronDir = null;
    return this.electronDir(target, step).then((function(_this) {
      return function(dir) {
        electronDir = dir;
        step("Packing the game", 70);
        fs.rmSync(work, {
          recursive: true,
          force: true
        });
        return _this.writeZipTo(gameZip, path.join(work, "game"));
      };
    })(this)).then((function(_this) {
      return function() {
        var app, full, l, len, len1, len2, m, mode, n, out, ref, ref1, ref2, ref3, ref4, ref5, relative, renamed, top;
        out = new JSZip();
        top = out.folder(name);
        ref = _this.listFiles(electronDir);
        for (l = 0, len = ref.length; l < len; l++) {
          ref1 = ref[l], relative = ref1[0], full = ref1[1], mode = ref1[2];
          if (relative === "resources/default_app.asar" || relative === ".complete") {
            continue;
          }
          renamed = relative;
          if (relative === t.binary) {
            renamed = (t.platform === "win32" ? exe + ".exe" : exe);
          }
          top.file(renamed, fs.createReadStream(full), {
            unixPermissions: mode,
            binary: true
          });
        }
        app = top.folder("resources/app");
        app.file("package.json", JSON.stringify(_this.electronPackage(project, name), null, 2));
        app.file("main.js", fs.readFileSync(path.join(__dirname, "player", "electron-main.js")));
        app.file("preload.js", fs.readFileSync(path.join(__dirname, "player", "electron-preload.js")));
        ref2 = _this.platformFiles(project);
        for (m = 0, len1 = ref2.length; m < len1; m++) {
          ref3 = ref2[m], relative = ref3[0], full = ref3[1];
          app.file(relative, fs.createReadStream(full), {
            binary: true
          });
        }
        if (_this.platformConfig(project).steamAppId) {
          top.file("steam_appid.txt", String(_this.platformConfig(project).steamAppId));
        }
        ref4 = _this.listFiles(path.join(work, "game"));
        for (n = 0, len2 = ref4.length; n < len2; n++) {
          ref5 = ref4[n], relative = ref5[0], full = ref5[1];
          app.file("game/" + relative, fs.createReadStream(full), {
            binary: true
          });
        }
        if (t.platform !== "win32") {
          top.file("README.txt", "Run " + exe + " to play " + name + ".\nIf it does not start, make it executable first: chmod +x " + exe + "\n");
        } else {
          top.file("README.txt", "Run " + exe + ".exe to play " + name + ". F11 switches full screen.\r\n");
        }
        step("Zipping", 85);
        return new Promise(function(resolve, reject) {
          fs.rmSync(output, {
            force: true
          });
          return out.generateNodeStream({
            type: "nodebuffer",
            streamFiles: true,
            compression: "DEFLATE",
            compressionOptions: {
              level: 6
            },
            platform: "UNIX"
          }).pipe(fs.createWriteStream(output)).on("finish", function() {
            return resolve(output);
          }).on("error", reject);
        });
      };
    })(this)).then((function(_this) {
      return function(file) {
        fs.rmSync(work, {
          recursive: true,
          force: true
        });
        return file;
      };
    })(this));
  };

  LocalBuilder.prototype.buildElectronMac = function(project, gameZip, step) {
    var app, id, name, output, work;
    name = this.safeName(project);
    work = path.join(this.work, project.id + "-macos");
    app = path.join(work, name + ".app");
    output = path.join(this.out, project.slug + "-macos.zip");
    id = ("dev.microstudio." + project.owner.nick + "." + project.slug).toLowerCase().replace(/[^a-z0-9.\-]/g, "-");
    step("Getting Electron", 20);
    return this.electronDir("macos", step).then((function(_this) {
      return function(dir) {
        step("Packing the game", 65);
        fs.rmSync(work, {
          recursive: true,
          force: true
        });
        fs.mkdirSync(work, {
          recursive: true
        });
        return _this.exec("ditto", [path.join(dir, "Electron.app"), app]);
      };
    })(this)).then((function(_this) {
      return function() {
        var appDir, full, l, len, ref, ref1, relative, resources;
        resources = path.join(app, "Contents", "Resources");
        fs.rmSync(path.join(resources, "default_app.asar"), {
          force: true
        });
        appDir = path.join(resources, "app");
        fs.mkdirSync(appDir, {
          recursive: true
        });
        fs.writeFileSync(path.join(appDir, "package.json"), JSON.stringify(_this.electronPackage(project, name), null, 2));
        fs.copyFileSync(path.join(__dirname, "player", "electron-main.js"), path.join(appDir, "main.js"));
        fs.copyFileSync(path.join(__dirname, "player", "electron-preload.js"), path.join(appDir, "preload.js"));
        ref = _this.platformFiles(project);
        for (l = 0, len = ref.length; l < len; l++) {
          ref1 = ref[l], relative = ref1[0], full = ref1[1];
          fs.mkdirSync(path.dirname(path.join(appDir, relative)), {
            recursive: true
          });
          fs.copyFileSync(full, path.join(appDir, relative));
        }
        if (_this.platformConfig(project).steamAppId) {
          fs.writeFileSync(path.join(appDir, "steam_appid.txt"), String(_this.platformConfig(project).steamAppId));
        }
        return _this.writeZipTo(gameZip, path.join(appDir, "game")).then(function() {
          var chain, fn, k, len1, m, plist, ref2, ref3, v;
          plist = path.join(app, "Contents", "Info.plist");
          chain = Promise.resolve();
          ref2 = [["CFBundleName", name], ["CFBundleDisplayName", name], ["CFBundleIdentifier", id], ["LSApplicationCategoryType", "public.app-category.games"]];
          fn = function(k, v) {
            return chain = chain.then(function() {
              return _this.exec("plutil", ["-replace", k, "-string", v, plist]);
            });
          };
          for (m = 0, len1 = ref2.length; m < len1; m++) {
            ref3 = ref2[m], k = ref3[0], v = ref3[1];
            fn(k, v);
          }
          return chain;
        }).then(function() {
          step("Making the icon", 75);
          return _this.macIcon(path.join(appDir, "game", "icon1024.png"), resources).then(function() {
            return fs.renameSync(path.join(resources, "AppIcon.icns"), path.join(resources, "electron.icns"));
          })["catch"](function(err) {
            return console.info("no icon: " + err.message);
          });
        });
      };
    })(this)).then((function(_this) {
      return function() {
        step("Signing", 85);
        return _this.exec("codesign", ["--force", "--deep", "--sign", "-", app]);
      };
    })(this)).then((function(_this) {
      return function() {
        step("Zipping", 92);
        fs.rmSync(output, {
          force: true
        });
        return _this.exec("ditto", ["-c", "-k", "--sequesterRsrc", "--keepParent", app, output]);
      };
    })(this)).then((function(_this) {
      return function() {
        fs.rmSync(work, {
          recursive: true,
          force: true
        });
        return output;
      };
    })(this));
  };

  LocalBuilder.prototype.startDownload = function(build, res) {
    var info;
    info = build.file_info;
    res.setHeader("Content-Type", info.file.endsWith(".apk") ? "application/vnd.android.package-archive" : "application/zip");
    res.setHeader("Content-Disposition", "attachment; filename=\"" + info.file + "\"");
    res.setHeader("Content-Length", info.length);
    return fs.createReadStream(info.path).pipe(res);
  };

  return LocalBuilder;

})();

module.exports = this.LocalBuilder;
