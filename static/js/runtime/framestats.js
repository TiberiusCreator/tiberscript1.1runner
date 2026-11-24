(function (root) {
  "use strict";

  var RATES = [24, 30, 48, 50, 56, 60, 72, 75, 85, 90, 100, 110, 120, 144, 160, 165, 170, 175, 180, 200, 220, 240, 280, 300, 360, 480, 500];

  function snapRate(hz) {
    for (var i = 0; i < RATES.length; i++) if (Math.abs(hz - RATES[i]) <= RATES[i] * 0.03) return RATES[i];
    return Math.round(hz);
  }

  function Ring(n) { this.v = new Float64Array(n); this.n = n; this.count = 0; this.at = 0; }
  Ring.prototype.push = function (x) { this.v[this.at] = x; this.at = (this.at + 1) % this.n; if (this.count < this.n) this.count++; };
  Ring.prototype.back = function (k) { return this.v[(this.at - 1 - k + this.n * 2) % this.n]; };
  Ring.prototype.clear = function () { this.count = 0; this.at = 0; };

  function quantile(sorted, q) {
    if (!sorted.length) return 0;
    var p = Math.min(sorted.length - 1, Math.max(0, q * (sorted.length - 1)));
    var lo = Math.floor(p), hi = Math.ceil(p);
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (p - lo);
  }

  function clockStep(now) {
    var best = Infinity, last = now(), steps = 0;
    for (var i = 0; i < 20000 && steps < 40; i++) {
      var t = now();
      if (t > last) { best = Math.min(best, t - last); last = t; steps++; }
    }
    return isFinite(best) ? best : 1;
  }

  function FrameStats(now) {
    this.now = now || (typeof performance !== "undefined" && performance.now ? function () { return performance.now(); } : function () { return Date.now(); });
    this.ticks = new Ring(1200);
    this.frames = new Ring(1200);
    this.updates = new Ring(1200);
    this.draws = new Ring(1200);
    this.steps = new Ring(1200);
    this.windowStart = 0;
    this.windowGaps = [];
    this.bestHz = 0;
    this.holdRate = false;
    this.clock = clockStep(this.now);
  }

  FrameStats.snapRate = snapRate;
  FrameStats.quantile = quantile;

  function windowHz(gaps) {
    var g = gaps.slice().sort(function (a, b) { return a - b; });
    var m = quantile(g, 0.5), sum = 0, n = 0;
    for (var i = 0; i < g.length; i++) if (g[i] >= m * 0.5 && g[i] <= m * 1.5) { sum += g[i]; n++; }
    return n ? 1000 / (sum / n) : 0;
  }
  FrameStats.windowHz = windowHz;

  FrameStats.prototype.tick = function (t) {
    var last = this.ticks.count ? this.ticks.back(0) : null;
    this.ticks.push(t);
    if (last === null) { this.windowStart = t; return; }
    var gap = t - last;
    if (gap > 1000) { this.windowStart = t; this.windowGaps.length = 0; return; }
    if (gap > 0) this.windowGaps.push(gap);
    if (t - this.windowStart >= 1000) {
      if (this.windowGaps.length >= 20 && !this.holdRate) {
        var hz = windowHz(this.windowGaps);
        if (hz > this.bestHz && hz < 2000) this.bestHz = hz;
      }
      this.windowStart = t;
      this.windowGaps.length = 0;
    }
  };

  FrameStats.prototype.frame = function (t, updateMs, drawMs, steps) {
    this.frames.push(t);
    this.updates.push(updateMs || 0);
    this.draws.push(drawMs || 0);
    this.steps.push(steps || 0);
  };

  FrameStats.prototype.screenHz = function () {
    if (this.bestHz > 0) return snapRate(this.bestHz);
    if (this.windowGaps.length >= 5) return snapRate(windowHz(this.windowGaps));
    return 60;
  };

  FrameStats.prototype.read = function (t, aimFps, unlocked) {
    var hz = this.screenHz(), period = 1000 / hz;
    unlocked = !!unlocked && aimFps > hz;
    var aim = aimFps > 0 ? (unlocked ? aimFps : Math.min(aimFps, hz)) : hz, aimMs = 1000 / aim;
    var unsynced = hz > 540;
    var out = { screenHz: hz, unsynced: unsynced, unlocked: unlocked, aim: aim, fps: 0, low: 0, worst: 0, frameMs: 0, dropped: 0, slow: 0, work: 0, update: 0, draw: 0, rest: 0, steps: 0, clock: this.clock, regular: false, frames: this.frames.count };
    var n = 0, first = 0, last = 0, upd = 0, drw = 0, stp = 0;
    for (var k = 0; k < this.frames.count; k++) {
      var ft = this.frames.back(k);
      if (t - ft > 1000) break;
      if (n === 0) last = ft;
      first = ft;
      upd += this.updates.back(k); drw += this.draws.back(k); stp += this.steps.back(k);
      n++;
    }
    if (n >= 2 && last > first) out.fps = (n - 1) * 1000 / (last - first);
    else if (n === 1) out.fps = 1;
    if (n > 0) { out.update = upd / n; out.draw = drw / n; out.work = out.update + out.draw; out.steps = stp / n; }
    out.frameMs = out.fps > 0 ? 1000 / out.fps : 0;
    out.rest = Math.max(0, out.frameMs - out.work);
    var gaps = [];
    for (k = 0; k + 1 < this.frames.count; k++) {
      var a = this.frames.back(k), b = this.frames.back(k + 1);
      if (t - a > 4000) break;
      var gap = a - b;
      if (gap > 1000) break;
      gaps.push(gap);
      if (gap > out.worst) out.worst = gap;
      if (gap > aimMs * 1.5) out.slow++;
    }
    if (gaps.length) {
      gaps.sort(function (x, y) { return x - y; });
      out.low = 1000 / quantile(gaps, 0.99);
    }
    if (unlocked) for (k = 0; k < gaps.length; k++) out.dropped += Math.max(0, Math.round(gaps[k] / period) - 1);
    var tg = [];
    for (k = 0; k + 1 < this.ticks.count; k++) {
      var ta = this.ticks.back(k), tb = this.ticks.back(k + 1);
      if (t - ta > 4000) break;
      var g2 = ta - tb;
      if (g2 > 1000) break;
      tg.push(g2);
      if (!unsynced && !unlocked) out.dropped += Math.max(0, Math.round(g2 / period) - 1);
    }
    if (tg.length >= 20) {
      var mean = 0, i;
      for (i = 0; i < tg.length; i++) mean += tg[i];
      mean /= tg.length;
      var dev = 0;
      for (i = 0; i < tg.length; i++) dev += (tg[i] - mean) * (tg[i] - mean);
      dev = Math.sqrt(dev / tg.length);
      out.regular = dev < Math.max(0.6, mean * 0.06);
      out.tickMs = mean;
    }
    return out;
  };

  FrameStats.prototype.verdict = function (r) {
    if (!r || r.frames < 30 || r.fps <= 0) return "";
    var aimMs = 1000 / r.aim;
    if (r.unsynced) return r.fps >= r.aim * 0.95 ? "" : "The browser draws as fast as it can (no screen beat): " + Math.round(r.fps) + " of the " + Math.round(r.aim) + " pictures aimed for";
    if (r.unlocked) return r.fps >= r.aim * 0.9 ? "" : "Unlocked, " + Math.round(r.fps) + " of the " + Math.round(r.aim) + " pictures aimed for: the game's code takes " + r.work.toFixed(1) + " ms of the " + aimMs.toFixed(1) + " ms each one has";
    if (r.screenHz <= 50 && r.regular) return "The browser draws only " + r.screenHz + " pictures a second: Low Power Mode, a battery saver, or a hidden window";
    if (r.fps >= r.aim * 0.95) return r.dropped > 0 && r.low < r.aim * 0.8 ? "Steady, with a stall now and then (the 1% low)" : "";
    if (r.work > aimMs * 0.85) return "The game's code takes " + r.work.toFixed(1) + " ms of a " + aimMs.toFixed(1) + " ms frame";
    if (r.regular && r.tickMs > aimMs * 1.4) return "The browser gives only " + Math.round(1000 / r.tickMs) + " pictures a second: Low Power Mode, a hidden window, or a battery setting";
    return "The game's code takes " + r.work.toFixed(1) + " ms: the other " + r.rest.toFixed(1) + " ms of each frame go to the browser and the graphics chip drawing the picture. Fewer pixels help";
  };

  root.FrameStats = FrameStats;
  if (typeof module !== "undefined" && module.exports) module.exports = FrameStats;
})(typeof window !== "undefined" ? window : this);

