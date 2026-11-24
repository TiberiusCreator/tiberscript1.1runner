var BanIP, BuildManager, Content, DB, FileStorage, HidBridge, RateLimiter, Session, TiberLibraries, WebApp, WebSocket, compression, cookieParser, express, fs, morgan, path, process,
  bind = function(fn, me){ return function(){ return fn.apply(me, arguments); }; };

compression = require("compression");

express = require("express");

cookieParser = require('cookie-parser');

fs = require("fs");

path = require("path");

DB = require(__dirname + "/db/db.js");

FileStorage = require(__dirname + "/filestorage/filestorage.js");

TiberLibraries = require(__dirname + "/tiberlibraries.js").TiberLibraries;

Content = require(__dirname + "/content/content.js");

WebApp = require(__dirname + "/webapp.js");

Session = require(__dirname + "/session/session.js");

RateLimiter = require(__dirname + "/ratelimiter.js");

BuildManager = require(__dirname + "/build/buildmanager.js");

WebSocket = require("ws");

process = require("process");

morgan = require("morgan");

BanIP = require(__dirname + "/banip.js");

HidBridge = require(__dirname + "/hidbridge.js");

this.Server = (function() {
  function Server(config, callback1) {
    var ref, ref1;
    this.config = config != null ? config : {};
    this.callback = callback1;
    this.exit = bind(this.exit, this);
    process.chdir(__dirname);
    this.app_data = this.config.app_data || "..";
    this.mailer = {
      sendMail: function(recipient, subject, text) {
        return console.info("send mail to:" + recipient + " subject:" + subject + " text:" + text);
      }
    };
    this.ip_ban_enabled = ((ref = this.config) != null ? ref.enable_ip_ban : void 0) === true;
    this.ban_ip = new BanIP(this, ((ref1 = this.config) != null ? ref1.ip_ban : void 0) || {});
    this.stats = {
      set: function(name, value) {},
      max: function(name, value) {},
      unique: function(name, id) {},
      inc: function(name) {},
      stop: function() {}
    };
    this.last_backup_time = 0;
    this.PROXY = this.config.proxy || false;
    if (this.config.realm === "production" && this.PROXY) {
      this.PORT = this.config.port || 8080;
      this.PROD = true;
    } else if (this.config.realm === "production") {
      this.PORT = 443;
      this.PROD = true;
    } else if (this.config.standalone) {
      this.PORT = this.config.port || 0;
    } else {
      this.PORT = this.config.port || 8080;
      this.PROD = false;
    }
    this.loadPlugins((function(_this) {
      return function() {
        return _this.create();
      };
    })(this));
  }

  Server.prototype.create = function() {
    var accessLogStream, app, folder, j, len, plugin, ref, static_files;
    app = express();
    if (this.PROXY) {
      app.set('trust proxy', true);
    }
    if (fs.existsSync(path.join(__dirname, "../logs"))) {
      accessLogStream = fs.createWriteStream(path.join(__dirname, "../logs/access.log"), {
        flags: 'a'
      });
      app.use(morgan('combined', {
        stream: accessLogStream
      }));
    }
    static_files = "../static";
    this.date_started = Date.now();
    this.rate_limiter = new RateLimiter(this);
    app.use((function(_this) {
      return function(req, res, next) {
        var referrer;
        if (_this.ip_ban_enabled) {
          if (_this.ban_ip.isBanned(req.ip)) {
            return res.status(429).send("Too many requests");
          }
          if (req.path === "/") {
            _this.ban_ip.request(req.ip);
          }
        }
        if (_this.rate_limiter.accept("request", "general") && _this.rate_limiter.accept("request_ip", req.ip)) {
          next();
        } else {
          res.status(500).send("");
        }
        _this.stats.inc("http_requests");
        _this.stats.unique("ip_addresses", req.ip);
        referrer = req.get("Referrer");
        if ((referrer != null) && !referrer.startsWith("http://localhost") && !referrer.startsWith("https://microstudio.io") && !referrer.startsWith("https://microstudio.dev")) {
          if (referrer.includes("=")) {
            referrer = referrer.substring(0, referrer.indexOf("="));
          }
          if (referrer.length > 120) {
            referrer = referrer.substring(0, 120);
          }
          return _this.stats.unique("referrer|" + referrer, req.ip);
        }
      };
    })(this));
    app.use(compression());
    app.use(cookieParser());
    ref = this.plugins;
    for (j = 0, len = ref.length; j < len; j++) {
      plugin = ref[j];
      if (plugin.getStaticFolder != null) {
        folder = plugin.getStaticFolder();
        app.use(express["static"](folder));
      }
    }
    app.use(express["static"](static_files));
    app.use("/microstudio.wiki", express["static"]("../microstudio.wiki", {
      dotfiles: "ignore"
    }));
    app.use("/docs", express["static"]("../docs", {
      dotfiles: "ignore"
    }));
    app.use("/lib/fontlib/ubuntu", express["static"]("node_modules/@fontsource/ubuntu"));
    app.use("/lib/fontlib/ubuntu-mono", express["static"]("node_modules/@fontsource/ubuntu-mono"));
    app.use("/lib/fontlib/source-sans-pro", express["static"]("node_modules/@fontsource/source-sans-pro"));
    app.use("/lib/fontlib/fontawesome", express["static"]("node_modules/@fortawesome/fontawesome-free"));
    app.use("/lib/ace", express["static"]("node_modules/ace-builds/src-min"));
    app.use("/lib/typescript", express["static"]("node_modules/typescript/lib"));
    app.use("/lib/marked/marked.js", express["static"]("node_modules/marked/marked.min.js"));
    app.use("/lib/dompurify/purify.js", express["static"]("node_modules/dompurify/dist/purify.min.js"));
    app.use("/lib/jquery/jquery.js", express["static"]("node_modules/jquery/dist/jquery.min.js"));
    app.use("/lib/jquery-ui", express["static"]("node_modules/jquery-ui-dist"));
    if (this.config.brython_path) {
      app.use("/lib/brython", express["static"](this.config.brython_path));
    } else {
      app.use("/lib/brython", express["static"]("node_modules/brython"));
    }
    app.use("/lib/qrcode", express["static"]("node_modules/qrcode/build"));
    app.use("/lib/wavefile", express["static"]("node_modules/wavefile/dist"));
    app.use("/lib/lamejs/lame.min.js", express["static"]("node_modules/lamejs/lame.min.js"));
    return this.db = new DB(this.app_data + "/data", (function(_this) {
      return function(db) {
        var host, k, len1, ref1;
        ref1 = _this.plugins;
        for (k = 0, len1 = ref1.length; k < len1; k++) {
          plugin = ref1[k];
          if (plugin.dbLoaded != null) {
            plugin.dbLoaded(db);
          }
        }
        if (_this.PROD && _this.PROXY) {
          _this.httpserver = require("http").createServer(app).listen(_this.PORT, "localhost");
          _this.use_cache = true;
          return _this.start(app, db);
        } else if (_this.PROD) {
          return require('greenlock-express').init({
            packageRoot: __dirname,
            configDir: "./greenlock.d",
            maintainerEmail: "contact@microstudio.dev",
            cluster: false
          }).ready(function(glx) {
            _this.httpserver = glx.httpsServer();
            _this.use_cache = true;
            glx.serveApp(app);
            return _this.start(app, db);
          });
        } else if (_this.config.standalone) {
          _this.use_cache = false;
          host = process.env.MS_LAN === "1" || _this.config.lan ? "0.0.0.0" : "127.0.0.1";
          _this.httpserver = require("http").createServer(app).listen(_this.PORT, host, function() {
            _this.PORT = _this.httpserver.address().port;
            _this.start(app, db);
            console.info("standalone running on port " + _this.PORT);
            if (_this.callback != null) {
              return _this.callback();
            }
          });
          return _this.explainListenError(function() {
            return _this.httpserver.listen(_this.PORT, host);
          });
        } else {
          _this.httpserver = require("http").createServer(app).listen(_this.PORT);
          _this.explainListenError(function() {
            return _this.httpserver.listen(_this.PORT);
          });
          _this.use_cache = false;
          return _this.start(app, db);
        }
      };
    })(this));
  };

  Server.prototype.explainListenError = function(listen) {
    var retried;
    retried = false;
    return this.httpserver.on("error", (function(_this) {
      return function(err) {
        if (err.code === "EADDRINUSE") {
          if (!retried && _this.stopOlderCopy()) {
            retried = true;
            console.info("microStudio was already running on port " + _this.PORT + ": that copy was stopped, this one takes its place");
            listen();
            return;
          }
          console.info("\nSomething else is already running on port " + _this.PORT + ": open http://localhost:" + _this.PORT);
          console.info("To start microStudio here, stop that program first, then run this again.\n");
          return process.exit(1);
        } else {
          throw err;
        }
      };
    })(this));
  };

  Server.prototype.stopOlderCopy = function() {
    var child, command, cwd, err, i, j, pid, run, wait;
    if (process.platform === "win32") {
      return false;
    }
    child = require("child_process");
    run = function(cmd, args) {
      var err;
      try {
        return child.execFileSync(cmd, args, {
          encoding: "utf8",
          stdio: ["ignore", "pipe", "ignore"]
        }).trim();
      } catch (error) {
        err = error;
        return "";
      }
    };
    pid = parseInt(run("lsof", ["-nP", "-t", "-iTCP:" + this.PORT, "-sTCP:LISTEN"]).split("\n")[0]);
    if (!(pid > 0) || pid === process.pid) {
      return false;
    }
    command = run("ps", ["-o", "command=", "-p", "" + pid]);
    cwd = run("lsof", ["-a", "-p", "" + pid, "-d", "cwd", "-Fn"]).split("\n").filter(function(l) {
      return l.charAt(0) === "n";
    }).map(function(l) {
      return l.slice(1);
    })[0];
    if (!/\bapp(\.js)?\b/.test(command) || !/node/.test(command) || cwd !== __dirname) {
      return false;
    }
    try {
      process.kill(pid, "SIGTERM");
    } catch (error) {
      err = error;
      return false;
    }
    wait = new Int32Array(new SharedArrayBuffer(4));
    for (i = j = 0; j < 60; i = j += 1) {
      Atomics.wait(wait, 0, 0, 100);
      if (run("lsof", ["-nP", "-t", "-iTCP:" + this.PORT, "-sTCP:LISTEN"]) === "") {
        return true;
      }
    }
    return false;
  };

  Server.prototype.start = function(app, db) {
    var j, l, len, ref;
    this.active_users = 0;
    this.io = new WebSocket.Server({
      server: this.httpserver,
      maxPayload: this.config.standalone ? 1000000000 : 40000000
    });
    this.sessions = [];
    this.hid_bridge = new HidBridge();
    console.info("controller bridge: " + (this.hid_bridge.available ? "on (controllers are read on this computer as their reports arrive, for every browser, by " + this.hid_bridge.way + ")" : "off. To turn it on: npm install node-hid in the server folder, then start the server again"));
    this.io.on("connection", (function(_this) {
      return function(socket, request) {
        var err;
        if (_this.ip_ban_enabled && _this.ban_ip.isBanned(request.ip)) {
          try {
            socket.close();
          } catch (error) {
            err = error;
          }
          return;
        }
        if ((request.url != null) && request.url.split("?")[0] === "/hidbridge") {
          return _this.hid_bridge.connection(socket, request);
        }
        socket.request = request;
        if (_this.PROXY) {
          socket.remoteAddress = request.headers['x-forwarded-for'] || request.connection.remoteAddress;
        } else {
          socket.remoteAddress = request.connection.remoteAddress;
        }
        return _this.sessions.push(new Session(_this, socket));
      };
    })(this));
    console.info("MAX PAYLOAD = " + this.io.options.maxPayload);
    this.session_check = setInterval(((function(_this) {
      return function() {
        return _this.sessionCheck();
      };
    })(this)), 10000);
    this.content = new Content(this, db, new FileStorage(this.app_data + "/files"));
    this.tiber_libraries = new TiberLibraries(this.content.files.folder);
    this.build_manager = new BuildManager(this);
    this.webapp = new WebApp(this, app);
    ref = this.webapp.languages;
    for (j = 0, len = ref.length; j < len; j++) {
      l = ref[j];
      this.content.translator.createLanguage(l);
    }
    process.on('SIGINT', (function(_this) {
      return function() {
        console.log("caught INT signal");
        return _this.exit();
      };
    })(this));
    process.on('SIGTERM', (function(_this) {
      return function() {
        console.log("caught TERM signal");
        return _this.exit();
      };
    })(this));
    return this.exitcheck = setInterval(((function(_this) {
      return function() {
        if (fs.existsSync("exit")) {
          _this.exit();
          fs.unlinkSync("exit");
        }
        if (fs.existsSync("update")) {
          _this.webapp.concatenator.refresh();
          return fs.unlinkSync("update");
        }
      };
    })(this)), 2000);
  };

  Server.prototype.exit = function() {
    if (this.exited) {
      process.exit(0);
    }
    this.httpserver.close();
    this.stats.stop();
    this.rate_limiter.close();
    this.io.close();
    this.db.close();
    this.content.close();
    clearInterval(this.exitcheck);
    clearInterval(this.session_check);
    this.exited = true;
    return setTimeout(((function(_this) {
      return function() {
        return _this.exit();
      };
    })(this)), 5000);
  };

  Server.prototype.sessionCheck = function() {
    var j, len, ref, s;
    ref = this.sessions;
    for (j = 0, len = ref.length; j < len; j++) {
      s = ref[j];
      if (s != null) {
        s.timeCheck();
      }
    }
  };

  Server.prototype.sessionClosed = function(session) {
    var index;
    index = this.sessions.indexOf(session);
    if (index >= 0) {
      return this.sessions.splice(index, 1);
    }
  };

  Server.prototype.loadPlugins = function(callback) {
    this.plugins = [];
    return fs.readdir("../plugins", (function(_this) {
      return function(err, files) {
        var funk;
        if (files == null) {
          files = [];
        }
        funk = function() {
          var f;
          if (files.length === 0) {
            return callback();
          } else {
            f = files.splice(0, 1)[0];
            return _this.loadPlugin("../plugins/" + f, funk);
          }
        };
        return funk();
      };
    })(this));
  };

  Server.prototype.loadPlugin = function(folder, callback) {
    var Plugin, err, p;
    if (fs.existsSync(folder + "/index.js")) {
      try {
        Plugin = require(folder + "/index.js");
        p = new Plugin(this);
        this.plugins.push(p);
        console.info("loaded plugin " + folder);
      } catch (error) {
        err = error;
        console.error(err);
      }
      return callback();
    } else {
      console.info("plugin " + folder + " has no index.js");
      return callback();
    }
  };

  return Server;

})();

module.exports = this.Server;
