var CONTENT_LIMITS, RateLimiterClass,
  indexOf = [].indexOf || function(item) { for (var i = 0, l = this.length; i < l; i++) { if (i in this && this[i] === item) return i; } return -1; };

CONTENT_LIMITS = ["create_project_user", "import_project_user", "file_upload_user", "create_file_user", "post_comment_user", "create_forum_post", "create_forum_reply", "search_forum"];

this.RateLimiter = (function() {
  function RateLimiter(server) {
    var i, len, name, ref, ref1;
    this.server = server;
    this.map = {};
    this.standalone = ((ref = this.server) != null ? (ref1 = ref.config) != null ? ref1.standalone : void 0 : void 0) === true;
    this.map.request = new RateLimiterClass(this, 1, 1000 * 100);
    this.map.request_ip = new RateLimiterClass(this, 1, 100 * 100);
    this.map.page_load_ip = new RateLimiterClass(this, 1, 30);
    this.map.login_ip = new RateLimiterClass(this, 1, 20);
    this.map.login_user = new RateLimiterClass(this, 2, 10);
    this.map.delete_account = new RateLimiterClass(this, 5, 5);
    this.map.send_mail_user = new RateLimiterClass(this, 5, 5);
    this.map.create_account_ip = new RateLimiterClass(this, 30, 30);
    this.map.create_project_user = new RateLimiterClass(this, 60, 10);
    this.map.import_project_user = new RateLimiterClass(this, 60, 10);
    this.map.file_upload_user = new RateLimiterClass(this, 10, 10);
    this.map.create_file_user = new RateLimiterClass(this, 5, 40);
    this.map.post_comment_user = new RateLimiterClass(this, 10, 10);
    this.map.create_forum_post = new RateLimiterClass(this, 60, 10);
    this.map.create_forum_reply = new RateLimiterClass(this, 10, 10);
    this.map.search_forum = new RateLimiterClass(this, 1, 15);
    if (this.standalone) {
      for (i = 0, len = CONTENT_LIMITS.length; i < len; i++) {
        name = CONTENT_LIMITS[i];
        delete this.map[name];
      }
    }
    this.interval = setInterval(((function(_this) {
      return function() {
        return _this.log();
      };
    })(this)), 5000);
  }

  RateLimiter.prototype.accept = function(type, key) {
    if (this.map[type] != null) {
      return this.map[type].accept(key);
    } else if (this.standalone && indexOf.call(CONTENT_LIMITS, type) >= 0) {
      return true;
    } else {
      return false;
    }
  };

  RateLimiter.prototype.close = function() {
    return clearInterval(this.interval);
  };

  RateLimiter.prototype.log = function() {
    var key, limiter, max, ref;
    ref = this.map;
    for (key in ref) {
      limiter = ref[key];
      limiter.checkTime();
      max = Math.round(limiter.max_count / limiter.quantity * 100);
      if (max > 10) {
        console.info("rate limiter " + key + " at " + max + "% for " + limiter.maxer);
      }
    }
  };

  return RateLimiter;

})();

RateLimiterClass = (function() {
  function RateLimiterClass(rate_limiter, minutes, quantity) {
    this.rate_limiter = rate_limiter;
    this.minutes = minutes;
    this.quantity = quantity;
    this.window = this.minutes * 60000;
    this.requests = {};
    this.max_count = 0;
    this.maxer = "";
    this.last_sweep = Date.now();
  }

  RateLimiterClass.prototype.checkTime = function() {
    var cutoff, key, now, ref, ref1, times;
    now = Date.now();
    if (now - this.last_sweep < this.window) {
      return;
    }
    this.last_sweep = now;
    cutoff = now - this.window;
    ref = this.requests;
    for (key in ref) {
      times = ref[key];
      while (times.length > 0 && times[0] <= cutoff) {
        times.shift();
      }
      if (times.length === 0) {
        delete this.requests[key];
      }
    }
    this.max_count = 0;
    this.maxer = "";
    ref1 = this.requests;
    for (key in ref1) {
      times = ref1[key];
      if (times.length > this.max_count) {
        this.max_count = times.length;
        this.maxer = key;
      }
    }
  };

  RateLimiterClass.prototype.accept = function(key) {
    var cutoff, now, times;
    if (key == null) {
      return false;
    }
    now = Date.now();
    cutoff = now - this.window;
    times = this.requests[key];
    if (times == null) {
      times = this.requests[key] = [];
    }
    while (times.length > 0 && times[0] <= cutoff) {
      times.shift();
    }
    if (times.length >= this.quantity) {
      return false;
    }
    times.push(now);
    if (times.length > this.max_count) {
      this.max_count = times.length;
      this.maxer = key;
    }
    return true;
  };

  return RateLimiterClass;

})();

module.exports = this.RateLimiter;
