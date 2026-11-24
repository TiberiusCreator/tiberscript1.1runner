var BLOCKED_IPS_FILE, DEFAULT_BAN_DURATION, DEFAULT_BURST_COUNT, DEFAULT_BURST_WINDOW, IDLE_FORGET, KnownIP, SWEEP_INTERVAL, fs, path;

fs = require('fs');

path = require('path');

BLOCKED_IPS_FILE = path.join(__dirname, 'blocked_ips.txt');

DEFAULT_BURST_COUNT = 12;

DEFAULT_BURST_WINDOW = 2000;

DEFAULT_BAN_DURATION = 3600000;

IDLE_FORGET = 600000;

SWEEP_INTERVAL = 300000;

KnownIP = (function() {
  function KnownIP(banip, ip1) {
    this.banip = banip;
    this.ip = ip1;
    this.times = [];
    this.last_seen = Date.now();
  }

  KnownIP.prototype.request = function() {
    var cutoff, now;
    now = Date.now();
    this.last_seen = now;
    cutoff = now - this.banip.burst_window;
    while (this.times.length > 0 && this.times[0] <= cutoff) {
      this.times.shift();
    }
    this.times.push(now);
    if (this.times.length >= this.banip.burst_count) {
      this.times = [];
      return this.banip.banIP(this.ip);
    }
  };

  return KnownIP;

})();

this.BanIP = (function() {
  function BanIP(server, options) {
    var base, err, i, ip, len, line, lines;
    this.server = server;
    if (options == null) {
      options = {};
    }
    this.known_ips = {};
    this.banned = {};
    this.burst_count = options.burst_count || DEFAULT_BURST_COUNT;
    this.burst_window = options.burst_window || DEFAULT_BURST_WINDOW;
    this.ban_duration = options.ban_duration || DEFAULT_BAN_DURATION;
    if (fs.existsSync(BLOCKED_IPS_FILE)) {
      try {
        lines = fs.readFileSync(BLOCKED_IPS_FILE, 'utf-8').split('\n');
        for (i = 0, len = lines.length; i < len; i++) {
          line = lines[i];
          ip = line.trim();
          if (ip === "" || ip.charAt(0) === "#") {
            continue;
          }
          this.banned[ip] = {
            permanent: true
          };
        }
      } catch (error) {
        err = error;
        console.error("BanIP: could not read " + BLOCKED_IPS_FILE + ":", err);
      }
    }
    try {
      this.write_stream = fs.createWriteStream(BLOCKED_IPS_FILE, {
        flags: 'a'
      });
    } catch (error) {
      err = error;
      console.error("BanIP: could not open " + BLOCKED_IPS_FILE + " for writing:", err);
    }
    this.sweep_interval = setInterval(((function(_this) {
      return function() {
        return _this.sweep();
      };
    })(this)), SWEEP_INTERVAL);
    if (typeof (base = this.sweep_interval).unref === "function") {
      base.unref();
    }
  }

  BanIP.prototype.banIP = function(ip, permanent) {
    var err, ref, ref1;
    if (permanent == null) {
      permanent = false;
    }
    if (!ip) {
      return;
    }
    if ((ref = this.banned[ip]) != null ? ref.permanent : void 0) {
      return;
    }
    if (permanent) {
      this.banned[ip] = {
        permanent: true
      };
      try {
        if ((ref1 = this.write_stream) != null) {
          ref1.write(ip + '\n');
        }
      } catch (error) {
        err = error;
        console.error("BanIP: could not record " + ip + ":", err);
      }
    } else {
      this.banned[ip] = {
        until: Date.now() + this.ban_duration
      };
    }
    return console.info("BanIP: " + ip + " blocked" + (permanent ? " permanently" : " for " + (Math.round(this.ban_duration / 60000)) + " min"));
  };

  BanIP.prototype.isBanned = function(ip) {
    var entry;
    if (!ip) {
      return false;
    }
    entry = this.banned[ip];
    if (entry == null) {
      return false;
    }
    if (entry.permanent) {
      return true;
    }
    if ((entry.until != null) && Date.now() >= entry.until) {
      delete this.banned[ip];
      return false;
    }
    return true;
  };

  BanIP.prototype.request = function(ip) {
    var knownip;
    if (!ip) {
      return;
    }
    knownip = this.known_ips[ip];
    if (!knownip) {
      knownip = this.known_ips[ip] = new KnownIP(this, ip);
    }
    return knownip.request();
  };

  BanIP.prototype.sweep = function() {
    var entry, ip, known, now, ref, ref1;
    now = Date.now();
    ref = this.known_ips;
    for (ip in ref) {
      known = ref[ip];
      if (now - known.last_seen > IDLE_FORGET) {
        delete this.known_ips[ip];
      }
    }
    ref1 = this.banned;
    for (ip in ref1) {
      entry = ref1[ip];
      if (!entry.permanent && (entry.until != null) && now >= entry.until) {
        delete this.banned[ip];
      }
    }
  };

  BanIP.prototype.close = function() {
    var err, ref;
    if (this.sweep_interval != null) {
      clearInterval(this.sweep_interval);
    }
    try {
      if ((ref = this.write_stream) != null) {
        ref.end();
      }
    } catch (error) {
      err = error;
    }
  };

  return BanIP;

})();

module.exports = this.BanIP;
