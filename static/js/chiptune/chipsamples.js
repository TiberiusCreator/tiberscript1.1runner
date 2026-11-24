(function (root) {
  "use strict";

  var RATE = 32000;


  function rng(seed) {
    var a = seed >>> 0 || 1;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return (((t ^ (t >>> 14)) >>> 0) / 4294967296) * 2 - 1;
    };
  }

  function midiHz(n) { return 440 * Math.pow(2, (n - 69) / 12); }

  function Biquad(type, f, q, gainDb, rate) {
    rate = rate || RATE;
    var w = 2 * Math.PI * f / rate, cs = Math.cos(w), sn = Math.sin(w);
    var alpha = sn / (2 * (q || 0.7071)), A = Math.pow(10, (gainDb || 0) / 40);
    var b0, b1, b2, a0, a1, a2;
    switch (type) {
      case "lp": b0 = (1 - cs) / 2; b1 = 1 - cs; b2 = b0; a0 = 1 + alpha; a1 = -2 * cs; a2 = 1 - alpha; break;
      case "hp": b0 = (1 + cs) / 2; b1 = -(1 + cs); b2 = b0; a0 = 1 + alpha; a1 = -2 * cs; a2 = 1 - alpha; break;
      case "bp": b0 = alpha; b1 = 0; b2 = -alpha; a0 = 1 + alpha; a1 = -2 * cs; a2 = 1 - alpha; break;
      case "peak": b0 = 1 + alpha * A; b1 = -2 * cs; b2 = 1 - alpha * A; a0 = 1 + alpha / A; a1 = -2 * cs; a2 = 1 - alpha / A; break;
      case "lowshelf": {
        var sa = 2 * Math.sqrt(A) * alpha;
        b0 = A * ((A + 1) - (A - 1) * cs + sa); b1 = 2 * A * ((A - 1) - (A + 1) * cs); b2 = A * ((A + 1) - (A - 1) * cs - sa);
        a0 = (A + 1) + (A - 1) * cs + sa; a1 = -2 * ((A - 1) + (A + 1) * cs); a2 = (A + 1) + (A - 1) * cs - sa;
        break;
      }
      case "highshelf": {
        var sb = 2 * Math.sqrt(A) * alpha;
        b0 = A * ((A + 1) + (A - 1) * cs + sb); b1 = -2 * A * ((A - 1) + (A + 1) * cs); b2 = A * ((A + 1) + (A - 1) * cs - sb);
        a0 = (A + 1) - (A - 1) * cs + sb; a1 = 2 * ((A - 1) - (A + 1) * cs); a2 = (A + 1) - (A - 1) * cs - sb;
        break;
      }
    }
    this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0; this.a1 = a1 / a0; this.a2 = a2 / a0;
    this.x1 = 0; this.x2 = 0; this.y1 = 0; this.y2 = 0;
  }
  Biquad.prototype.process = function (x) {
    var y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y;
    return y;
  };

  function run(buf, filters) {
    for (var i = 0; i < buf.length; i++) {
      var x = buf[i];
      for (var k = 0; k < filters.length; k++) x = filters[k].process(x);
      buf[i] = x;
    }
    return buf;
  }

  function normalize(buf, peakTo) {
    var p = 0;
    for (var i = 0; i < buf.length; i++) p = Math.max(p, Math.abs(buf[i]));
    if (p > 0) for (i = 0; i < buf.length; i++) buf[i] *= (peakTo || 0.95) / p;
    return buf;
  }

  function fadeOut(buf, seconds) {
    var n = Math.min(buf.length, Math.round(seconds * RATE));
    for (var i = 0; i < n; i++) buf[buf.length - 1 - i] *= i / n;
    return buf;
  }

  function crossfadeLoop(buf, start, end, xf) {
    xf = Math.min(xf, start, end - start);
    for (var i = 0; i < xf; i++) {
      var t = i / xf;
      var a = end - xf + i, b = start - xf + i;
      buf[a] = buf[a] * Math.cos(t * Math.PI / 2) + buf[b] * Math.sin(t * Math.PI / 2);
    }
    return buf;
  }


  function pluck(freq, seconds, opts) {
    opts = opts || {};
    var n = Math.round(seconds * RATE), out = new Float32Array(n);
    var period = RATE / freq;
    var N = Math.floor(period), frac = period - N;
    var line = new Float32Array(N + 2);
    var rnd = rng(opts.seed || 7);
    var bright = opts.bright === undefined ? 0.7 : opts.bright;
    var lp = 0;
    for (var i = 0; i < N + 2; i++) {
      var x = rnd();
      lp = lp + (x - lp) * (0.15 + 0.85 * bright);
      line[i] = lp;
    }
    var pick = Math.max(1, Math.round((opts.pick || 0.13) * N));
    var exc = new Float32Array(N + 2);
    for (i = 0; i < N + 2; i++) exc[i] = line[i] - (i >= pick ? line[i - pick] : 0);
    line = exc;
    var decay = opts.decay || 2;
    var g = Math.pow(10, -3 / (decay * freq));
    var damp = opts.damp === undefined ? 0.5 : opts.damp;
    var c = (1 - frac) / (1 + frac), ap = 0, apIn = 0;
    var pos = 0, last = 0;
    for (i = 0; i < n; i++) {
      var cur = line[pos];
      var nxt = line[(pos + 1) % (N + 1)];
      var avg = cur * (1 - damp) + nxt * damp;
      var y = c * (avg - ap) + apIn;
      apIn = avg;
      ap = y;
      out[i] = cur;
      line[pos] = y * g;
      pos = (pos + 1) % (N + 1);
      last = cur;
    }
    return out;
  }

  function addInto(dst, src, at, gain) {
    for (var i = 0; i < src.length && at + i < dst.length; i++) if (at + i >= 0) dst[at + i] += src[i] * gain;
  }


  function distort(buf, drive, tight) {
    var pre = [new Biquad("hp", tight ? 180 : 110, 0.7), new Biquad("peak", 780, 0.9, 7)];
    var mid = [new Biquad("lp", 6500, 0.7)];
    for (var i = 0; i < buf.length; i++) {
      var x = buf[i];
      x = pre[0].process(x);
      x = pre[1].process(x);
      x = Math.tanh(x * drive + 0.18) - Math.tanh(0.18);
      x = mid[0].process(x);
      x = Math.tanh(x * 2.6 - 0.1) + Math.tanh(0.1);
      buf[i] = x;
    }
    return buf;
  }

  function cabinet(buf, scoop) {
    return run(buf, [
      new Biquad("hp", 75, 0.8),
      new Biquad("peak", 110, 1.1, 4),
      new Biquad("peak", 520, 0.9, -(scoop === undefined ? 6 : scoop)),
      new Biquad("peak", 2400, 1.3, 5),
      new Biquad("lp", 5200, 0.9),
      new Biquad("lp", 6800, 0.6),
      new Biquad("peak", 7800, 3, -8)
    ]);
  }

  function guitar(notes, seconds, opts) {
    opts = opts || {};
    var n = Math.round(seconds * RATE), dry = new Float32Array(n);
    var strum = opts.strum === undefined ? 0.006 : opts.strum;
    notes.forEach(function (m, k) {
      var cents = (k === 0 ? 0 : (k % 2 ? 3 : -2));
      var s = pluck(midiHz(m) * Math.pow(2, cents / 1200), seconds, {
        decay: opts.decay || 3.5, bright: opts.bright === undefined ? 0.8 : opts.bright,
        pick: 0.1 + k * 0.03, seed: 100 + m * 7 + k, damp: opts.damp
      });
      addInto(dry, s, Math.round(k * strum * RATE), 1 / Math.sqrt(notes.length));
    });
    if (opts.clean) {
      run(dry, [new Biquad("hp", 80, 0.7), new Biquad("peak", 3000, 1, 3), new Biquad("lp", 7000, 0.7)]);
      return normalize(dry, 0.9);
    }
    distort(dry, opts.drive || 38, opts.tight);
    cabinet(dry, opts.scoop);
    return normalize(dry, 0.92);
  }


  function drum(seconds, fn, seed) {
    var n = Math.round(seconds * RATE), out = new Float32Array(n), rnd = rng(seed || 9);
    var st = { ph: 0, ph2: 0 };
    for (var i = 0; i < n; i++) out[i] = fn(i / RATE, rnd, st);
    return out;
  }

  var METAL = [205.3, 304.4, 369.6, 522.7, 540, 800];
  function metal(seconds, decay, seed, hpHz, bpHz, trash) {
    var n = Math.round(seconds * RATE), out = new Float32Array(n), rnd = rng(seed);
    var ph = [0, 0, 0, 0, 0, 0];
    for (var i = 0; i < n; i++) {
      var t = i / RATE, s = 0;
      for (var k = 0; k < 6; k++) {
        ph[k] += METAL[k] * (trash ? 2.1 : 1.7) / RATE;
        s += (ph[k] % 1) < 0.5 ? 1 : -1;
      }
      s = s / 6 * 0.6 + rnd() * 0.55;
      if (trash) s *= 1 + 0.6 * Math.sin(t * 2 * Math.PI * 413);
      out[i] = s * Math.exp(-t / decay) * (1 - Math.exp(-t * 900));
    }
    run(out, [new Biquad("hp", hpHz, 0.8), new Biquad("hp", hpHz, 0.8), new Biquad("peak", bpHz, 0.8, 6)]);
    return normalize(out, 0.9);
  }

  var MAKERS = {
    guitar_power: { name: "power chord (dist)", group: "guitar", root: 40, make: function () {
      var g = guitar([40, 47, 52], 1.6, { drive: 42, decay: 6 });
      crossfadeLoop(g, 16000, 48000, 2400);
      return { data: g.subarray(0, 48000), loopStart: 16000, loopEnd: 48000 };
    } },
    guitar_chug: { name: "palm-muted chug", group: "guitar", root: 40, make: function () {
      var g = guitar([40, 47, 52], 0.34, { drive: 34, decay: 0.16, bright: 0.45, damp: 0.62, tight: true, strum: 0.003, scoop: 4 });
      return { data: fadeOut(g, 0.04) };
    } },
    guitar_lead: { name: "lead (dist)", group: "guitar", root: 52, make: function () {
      var g = guitar([52], 1.5, { drive: 55, decay: 8, bright: 0.85, scoop: 2 });
      crossfadeLoop(g, 12000, 44000, 2400);
      return { data: g.subarray(0, 44000), loopStart: 12000, loopEnd: 44000 };
    } },
    guitar_octave: { name: "octave riff (dist)", group: "guitar", root: 40, make: function () {
      var g = guitar([40, 52], 1.4, { drive: 40, decay: 5 });
      crossfadeLoop(g, 14000, 42000, 2400);
      return { data: g.subarray(0, 42000), loopStart: 14000, loopEnd: 42000 };
    } },
    guitar_clean: { name: "clean guitar", group: "guitar", root: 52, make: function () {
      return { data: fadeOut(guitar([52], 1.8, { clean: true, decay: 2.2, bright: 0.6 }), 0.2) };
    } },
    guitar_squeal: { name: "pinch squeal", group: "guitar", root: 76, make: function () {
      var n = Math.round(1.1 * RATE), out = new Float32Array(n), ph = 0;
      for (var i = 0; i < n; i++) {
        var t = i / RATE, f = midiHz(76) * (1 + 0.03 * Math.min(1, t * 3) + 0.012 * Math.sin(t * 2 * Math.PI * 6) * Math.min(1, t * 2));
        ph += f / RATE;
        out[i] = (Math.sin(ph * 6.2832) + 0.4 * Math.sin(ph * 12.566) + 0.2 * Math.sin(ph * 18.85)) * Math.exp(-t * 1.4) * Math.min(1, t * 400);
      }
      distort(out, 30);
      cabinet(out, 2);
      return { data: fadeOut(normalize(out, 0.9), 0.1) };
    } },
    bass_pick: { name: "bass (picked)", group: "bass", root: 28, make: function () {
      var b = pluck(midiHz(28), 1.4, { decay: 3, bright: 0.75, pick: 0.12, seed: 55 });
      for (var i = 0; i < b.length; i++) b[i] = Math.tanh(b[i] * 2.2) * 0.8;
      run(b, [new Biquad("hp", 35, 0.7), new Biquad("peak", 90, 1, 4), new Biquad("peak", 1400, 1, 5), new Biquad("lp", 4200, 0.7)]);
      normalize(b, 0.92);
      crossfadeLoop(b, 12000, 36000, 2000);
      return { data: b.subarray(0, 36000), loopStart: 12000, loopEnd: 36000 };
    } },
    bass_finger: { name: "bass (finger)", group: "bass", root: 28, make: function () {
      var b = pluck(midiHz(28), 1.4, { decay: 2.5, bright: 0.35, pick: 0.3, seed: 56 });
      run(b, [new Biquad("hp", 30, 0.7), new Biquad("lp", 1800, 0.7)]);
      normalize(b, 0.92);
      crossfadeLoop(b, 12000, 36000, 2000);
      return { data: b.subarray(0, 36000), loopStart: 12000, loopEnd: 36000 };
    } },
    bass_slap: { name: "bass (slap)", group: "bass", root: 28, make: function () {
      var b = pluck(midiHz(28), 0.9, { decay: 1.2, bright: 1, pick: 0.04, seed: 57 });
      var pop = drum(0.02, function (t, r) { return r() * Math.exp(-t * 300); }, 58);
      addInto(b, pop, 0, 0.5);
      for (var i = 0; i < b.length; i++) b[i] = Math.tanh(b[i] * 1.6);
      run(b, [new Biquad("hp", 30, 0.7), new Biquad("peak", 2500, 1, 6), new Biquad("lp", 7000, 0.7)]);
      return { data: fadeOut(normalize(b, 0.92), 0.1) };
    } },

    kick_metal: { name: "kick (metal)", group: "drums", gm: 36, make: function () {
      var k = drum(0.34, function (t, r, st) {
        var f = 48 + 140 * Math.exp(-t * 45) + 900 * Math.exp(-t * 400);
        st.ph += f / RATE;
        var body = Math.sin(st.ph * 6.2832) * Math.exp(-t * 10);
        var click = r() * Math.exp(-t * 900) * 0.9;
        return Math.tanh((body + click) * 1.8);
      }, 11);
      run(k, [new Biquad("peak", 3500, 1.2, 5), new Biquad("lp", 9000, 0.7)]);
      return { data: normalize(k, 0.95) };
    } },
    kick_deep: { name: "kick (deep)", group: "drums", gm: 35, make: function () {
      return { data: normalize(drum(0.5, function (t, r, st) {
        st.ph += (42 + 90 * Math.exp(-t * 30)) / RATE;
        return Math.tanh((Math.sin(st.ph * 6.2832) * Math.exp(-t * 7) + r() * Math.exp(-t * 500) * 0.4) * 1.5);
      }, 12), 0.95) };
    } },
    snare_metal: { name: "snare (metal)", group: "drums", gm: 38, make: function () {
      var s = drum(0.32, function (t, r, st) {
        st.ph += 185 / RATE; st.ph2 += 330 / RATE;
        var body = (Math.sin(st.ph * 6.2832) * 0.8 + Math.sin(st.ph2 * 6.2832) * 0.4) * Math.exp(-t * 26);
        var wires = r() * (Math.exp(-t * 13) * 0.9 + Math.exp(-t * 90) * 0.6);
        return Math.tanh((body + wires) * 1.6);
      }, 13);
      run(s, [new Biquad("hp", 120, 0.7), new Biquad("peak", 250, 1, 3), new Biquad("peak", 5000, 0.8, 4), new Biquad("lp", 11000, 0.7)]);
      return { data: normalize(s, 0.95) };
    } },
    snare_rim: { name: "snare (rimshot)", group: "drums", gm: 40, make: function () {
      var s = drum(0.3, function (t, r, st) {
        st.ph += 200 / RATE; st.ph2 += 1650 / RATE;
        return Math.tanh((Math.sin(st.ph * 6.2832) * Math.exp(-t * 20) + Math.sin(st.ph2 * 6.2832) * 0.6 * Math.exp(-t * 70) + r() * Math.exp(-t * 11)) * 2);
      }, 14);
      run(s, [new Biquad("hp", 150, 0.7), new Biquad("lp", 11000, 0.7)]);
      return { data: normalize(s, 0.95) };
    } },
    hat_closed: { name: "hi-hat closed", group: "drums", gm: 42, make: function () { return { data: metal(0.09, 0.025, 21, 7000, 10000) }; } },
    hat_pedal: { name: "hi-hat pedal", group: "drums", gm: 44, make: function () { return { data: metal(0.12, 0.04, 22, 6000, 9000) }; } },
    hat_open: { name: "hi-hat open", group: "drums", gm: 46, make: function () { return { data: fadeOut(metal(0.55, 0.22, 23, 6000, 9500), 0.1) }; } },
    tom_hi: { name: "tom high", group: "drums", gm: 48, make: function () { return { data: tom(210, 24) }; } },
    tom_mid: { name: "tom mid", group: "drums", gm: 45, make: function () { return { data: tom(150, 25) }; } },
    tom_floor: { name: "tom floor", group: "drums", gm: 41, make: function () { return { data: tom(95, 26) }; } },
    crash: { name: "crash", group: "drums", gm: 49, make: function () { return { data: fadeOut(metal(1.8, 0.7, 31, 3500, 7000), 0.3) }; } },
    crash2: { name: "crash 2", group: "drums", gm: 57, make: function () { return { data: fadeOut(metal(1.5, 0.55, 35, 4200, 8000), 0.3) }; } },
    china: { name: "china", group: "drums", gm: 52, make: function () { return { data: fadeOut(metal(1.4, 0.45, 32, 1800, 3600, true), 0.3) }; } },
    ride: { name: "ride", group: "drums", gm: 51, make: function () {
      var r = metal(1.6, 0.8, 33, 5000, 8500);
      var bell = drum(1.6, function (t, rn, st) { st.ph += 2250 / RATE; st.ph2 += 3420 / RATE; return (Math.sin(st.ph * 6.2832) + 0.6 * Math.sin(st.ph2 * 6.2832)) * Math.exp(-t * 2.2) * 0.25; }, 34);
      addInto(r, bell, 0, 1);
      return { data: fadeOut(normalize(r, 0.85), 0.3) };
    } },
    ride_bell: { name: "ride bell", group: "drums", gm: 53, make: function () {
      return { data: fadeOut(normalize(drum(1.4, function (t, r, st) {
        st.ph += 2210 / RATE; st.ph2 += 3350 / RATE;
        return (Math.sin(st.ph * 6.2832) + 0.7 * Math.sin(st.ph2 * 6.2832) + r() * 0.2 * Math.exp(-t * 30)) * Math.exp(-t * 2.8);
      }, 36), 0.9), 0.3) };
    } },
    splash: { name: "splash", group: "drums", gm: 55, make: function () { return { data: fadeOut(metal(0.8, 0.25, 37, 5000, 9000), 0.2) }; } },
    clap: { name: "clap", group: "drums", gm: 39, make: function () {
      var c = drum(0.3, function (t, r) {
        var e = 0;
        [0, 0.011, 0.022, 0.03].forEach(function (s) { if (t >= s) e = Math.max(e, Math.exp(-(t - s) * 180)); });
        e = Math.max(e, t > 0.03 ? 0.6 * Math.exp(-(t - 0.03) * 14) : 0);
        return r() * e;
      }, 38);
      run(c, [new Biquad("bp", 1400, 0.9)]);
      return { data: normalize(c, 0.9) };
    } },

    strings: { name: "strings", group: "more", root: 60, make: function () { return sustained(60, function (t, f, ph, k) {
      var s = 0;
      for (var j = 0; j < 7; j++) s += ((ph * (1 + (j - 3) * 0.0022) + j * 0.137) % 1) * 2 - 1;
      return s / 7;
    }, 0.18, [new Biquad("lp", 3800, 0.7), new Biquad("peak", 1200, 1, 3)]); } },
    choir: { name: "choir aah", group: "more", root: 60, make: function () {
      var n = Math.round(1.6 * RATE), out = new Float32Array(n);
      [0, 1, 2].forEach(function (v) {
        var src = new Float32Array(n), ph = 0, f = midiHz(60) * (1 + (v - 1) * 0.004);
        for (var i = 0; i < n; i++) {
          ph += f / RATE;
          var p = ph % 1;
          src[i] = p < 0.4 ? Math.sin(p / 0.4 * Math.PI) : 0;
        }
        var formants = [new Biquad("bp", 800, 6), new Biquad("bp", 1150, 7), new Biquad("bp", 2900, 9)];
        for (var j = 0; j < n; j++) {
          var x = src[j];
          out[j] += formants[0].process(x) * 1 + formants[1].process(x) * 0.6 + formants[2].process(x) * 0.25;
        }
      });
      for (var i = 0; i < n; i++) out[i] *= Math.min(1, i / (0.25 * RATE));
      normalize(out, 0.9);
      crossfadeLoop(out, 16000, 48000, 4000);
      return { data: out.subarray(0, 48000), loopStart: 16000, loopEnd: 48000 };
    } },
    brass: { name: "brass", group: "more", root: 60, make: function () { return sustained(60, function (t, f, ph) {
      return ((ph % 1) * 2 - 1);
    }, 0.04, [new Biquad("lp", 2600, 1.2), new Biquad("peak", 1100, 1, 4)], function (t) { return 0.35 + 0.65 * Math.min(1, t * 12); }); } },
    organ: { name: "organ", group: "more", root: 60, make: function () { return sustained(60, function (t, f, ph) {
      var s = 0;
      [[1, 1], [2, 0.8], [3, 0.6], [4, 0.5], [6, 0.3], [8, 0.3]].forEach(function (d) { s += Math.sin(ph * d[0] * 6.2832) * d[1]; });
      return s / 3;
    }, 0.01, []); } },
    synth_lead: { name: "synth lead (saw)", group: "more", root: 60, make: function () { return sustained(60, function (t, f, ph) {
      return ((ph % 1) * 2 - 1) * 0.6 + (((ph * 1.004) % 1) * 2 - 1) * 0.4;
    }, 0.005, [new Biquad("lp", 6000, 0.8)]); } },
    orch_hit: { name: "orchestra hit", group: "more", root: 60, make: function () {
      var n = Math.round(0.7 * RATE), out = new Float32Array(n), rnd = rng(41);
      var notes = [48, 55, 60, 64, 67, 72];
      notes.forEach(function (m, k) {
        var ph = 0, f = midiHz(m);
        for (var i = 0; i < n; i++) { ph += f * (1 + (k % 3 - 1) * 0.003) / RATE; out[i] += ((ph % 1) * 2 - 1) / notes.length; }
      });
      for (var i = 0; i < n; i++) { var t = i / RATE; out[i] = (out[i] + rnd() * 0.3 * Math.exp(-t * 40)) * Math.exp(-t * 5.5); }
      run(out, [new Biquad("lp", 5000, 0.8), new Biquad("peak", 300, 1, 3)]);
      return { data: fadeOut(normalize(out, 0.95), 0.08) };
    } },
    timpani: { name: "timpani", group: "more", root: 43, make: function () {
      return { data: fadeOut(normalize(drum(1.6, function (t, r, st) {
        st.ph += midiHz(43) / RATE;
        return (Math.sin(st.ph * 6.2832) + 0.5 * Math.sin(st.ph * 1.504 * 6.2832) + 0.25 * Math.sin(st.ph * 1.98 * 6.2832)) * Math.exp(-t * 2.4) + r() * 0.15 * Math.exp(-t * 60);
      }, 42), 0.9), 0.3) };
    } },
    piano: { name: "piano", group: "more", root: 60, make: function () {
      var n = Math.round(2 * RATE), out = new Float32Array(n), f = midiHz(60);
      for (var h = 1; h <= 12; h++) {
        var fh = f * h * Math.sqrt(1 + 0.0004 * h * h), amp = 1 / h, dec = 1.2 + h * 0.9, ph = 0;
        for (var i = 0; i < n; i++) { ph += fh / RATE; out[i] += Math.sin(ph * 6.2832) * amp * Math.exp(-i / RATE * dec); }
      }
      return { data: fadeOut(normalize(out, 0.9), 0.2) };
    } },
    bell: { name: "bell", group: "more", root: 72, make: function () {
      var n = Math.round(1.8 * RATE), out = new Float32Array(n), f = midiHz(72), ph = 0, pm = 0;
      for (var i = 0; i < n; i++) {
        var t = i / RATE;
        pm += f * 3.5 / RATE; ph += f / RATE;
        out[i] = Math.sin(ph * 6.2832 + Math.sin(pm * 6.2832) * 2.2 * Math.exp(-t * 3)) * Math.exp(-t * 2);
      }
      return { data: fadeOut(normalize(out, 0.9), 0.2) };
    } }
  };

  function tom(f0, seed) {
    var t = drum(0.55, function (t, r, st) {
      st.ph += f0 * (1 + 0.45 * Math.exp(-t * 16)) / RATE;
      return Math.tanh((Math.sin(st.ph * 6.2832) * Math.exp(-t * 6.5) + r() * 0.35 * Math.exp(-t * 60)) * 1.4);
    }, seed);
    run(t, [new Biquad("peak", f0 * 2.5, 1, 3), new Biquad("lp", 8000, 0.7)]);
    return fadeOut(normalize(t, 0.95), 0.08);
  }

  function sustained(rootNote, fn, attack, filters, env) {
    var f = midiHz(rootNote), period = Math.round(RATE / f), fx = RATE / period;
    var n = Math.round(1.5 * RATE), out = new Float32Array(n), ph = 0;
    for (var i = 0; i < n; i++) {
      var t = i / RATE;
      ph += fx / RATE;
      out[i] = fn(t, fx, ph, i) * Math.min(1, t / Math.max(0.001, attack)) * (env ? env(t) : 1);
    }
    run(out, filters || []);
    normalize(out, 0.9);
    var loopStart = period * Math.ceil(0.5 * RATE / period);
    var loopEnd = loopStart + period * Math.round(0.6 * RATE / period);
    crossfadeLoop(out, loopStart, loopEnd, period * 8);
    return { data: out.subarray(0, loopEnd), loopStart: loopStart, loopEnd: loopEnd, root: rootNote + 12 * Math.log(fx / f) / Math.LN2 };
  }

  var cache = {};

  function make(id) {
    if (cache[id]) return cache[id];
    var m = MAKERS[id];
    if (!m) return null;
    var r = m.make();
    var data = r.data instanceof Float32Array ? r.data : Float32Array.from(r.data);
    return (cache[id] = {
      data: data, rate: RATE, root: r.root !== undefined ? r.root : (m.root !== undefined ? m.root : 60),
      loopStart: r.loopStart === undefined ? -1 : r.loopStart, loopEnd: r.loopEnd === undefined ? -1 : r.loopEnd
    });
  }

  function info(id) {
    var m = MAKERS[id];
    if (!m) return null;
    return { id: id, name: m.name, group: m.group, rate: RATE, root: m.root !== undefined ? m.root : 60, gm: m.gm, loopStart: -1, loopEnd: -1 };
  }

  function list(group) {
    return Object.keys(MAKERS).filter(function (k) { return !group || MAKERS[k].group === group; }).map(info);
  }

  function kitMap() {
    var map = {};
    Object.keys(MAKERS).forEach(function (k) {
      var m = MAKERS[k];
      if (m.gm !== undefined) map[m.gm] = { lib: k, sample: -1 };
    });
    return map;
  }

  var GM = {};
  Object.keys(MAKERS).forEach(function (k) { if (MAKERS[k].gm !== undefined) GM[k] = MAKERS[k].gm; });

  var ChipSamples = {
    RATE: RATE,
    make: make,
    info: info,
    list: list,
    kitMap: kitMap,
    GM: GM,
    pluck: pluck,
    guitar: guitar,
    Biquad: Biquad,
    crossfadeLoop: crossfadeLoop
  };

  root.ChipSamples = ChipSamples;
  if (typeof module === "object" && module.exports) module.exports = ChipSamples;
})(typeof window !== "undefined" ? window : globalThis);

