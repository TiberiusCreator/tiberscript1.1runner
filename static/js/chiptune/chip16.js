(function (root) {
  "use strict";

  var S = root.ChipSynth;
  var clamp = S.clamp;


  function b64ToBytes(b64) {
    if (!b64) return new Uint8Array(0);
    if (typeof atob === "function") {
      var bin = atob(b64), out = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      return out;
    }
    return new Uint8Array(Buffer.from(b64, "base64"));
  }

  function bytesToB64(bytes) {
    if (typeof btoa === "function") {
      var s = "", chunk = 0x8000;
      for (var i = 0; i < bytes.length; i += chunk) s += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
      return btoa(s);
    }
    return Buffer.from(bytes).toString("base64");
  }

  function makePcm(name, floats, rate, opts) {
    opts = opts || {};
    var n = floats.length, bytes = new Uint8Array(n * 2);
    for (var i = 0; i < n; i++) {
      var v = Math.round(clamp(floats[i], -1, 1) * 32767);
      bytes[i * 2] = v & 255;
      bytes[i * 2 + 1] = (v >> 8) & 255;
    }
    return {
      name: name || "sample", rate: rate || 32000, root: opts.root === undefined ? 60 : opts.root,
      loopStart: opts.loopStart === undefined ? -1 : opts.loopStart,
      loopEnd: opts.loopEnd === undefined ? -1 : opts.loopEnd,
      data: bytesToB64(bytes)
    };
  }

  function libPcm(id) {
    var L = root.ChipSamples;
    var info = L && L.info(id);
    return {
      name: info ? info.name : id, lib: id, rate: info ? info.rate : 32000, root: info ? info.root : 60,
      loopStart: info ? info.loopStart : -1, loopEnd: info ? info.loopEnd : -1
    };
  }

  var pcmCache = {};
  function resolvePcm(p) {
    if (!p) return null;
    if (p.lib) {
      var key = "lib:" + p.lib;
      if (pcmCache[key]) return pcmCache[key];
      var L = root.ChipSamples;
      var made = L ? L.make(p.lib) : null;
      if (!made) return null;
      return (pcmCache[key] = {
        data: made.data, rate: made.rate, root: made.root,
        loopStart: made.loopStart, loopEnd: made.loopEnd, key: key
      });
    }
    var k2 = (p.name || "") + "@" + (p.data ? p.data.length + ":" + p.data.slice(0, 64) + p.data.slice(-64) : "") + "@" + p.rate;
    var hit = pcmCache[k2];
    if (hit && hit.src === p.data) {
      hit.root = p.root; hit.loopStart = p.loopStart; hit.loopEnd = p.loopEnd;
      return hit;
    }
    var bytes = b64ToBytes(p.data), n = bytes.length >> 1, f = new Float32Array(n);
    for (var i = 0; i < n; i++) {
      var v = bytes[i * 2] | (bytes[i * 2 + 1] << 8);
      if (v & 0x8000) v -= 0x10000;
      f[i] = v / 32768;
    }
    return (pcmCache[k2] = { data: f, rate: p.rate || 32000, root: p.root === undefined ? 60 : p.root, loopStart: p.loopStart, loopEnd: p.loopEnd, src: p.data, key: k2 });
  }

  function samplePlan(v, note) {
    var inst = v.instrument, list = v.pcm || (v.song && v.song.pcm) || null;
    if (!inst) return null;
    var m = inst.map && inst.map[note];
    var entry = null;
    if (m) {
      if (m.sample >= 0 && list) entry = list[m.sample] || null;
      else if (m.lib) entry = libPcm(m.lib);
    }
    if (!entry && !m) {
      if (inst.sample >= 0 && list) entry = list[inst.sample] || null;
      if (!entry && inst.lib) entry = libPcm(inst.lib);
    }
    if (!entry) return null;
    var pcm = resolvePcm(entry);
    if (!pcm) return null;
    var root = m ? (m.root !== undefined ? m.root : note) : (inst.root !== undefined ? inst.root : pcm.root);
    return { pcm: pcm, root: root, fixed: !!m };
  }

  function OnePole(rate, hz, highpass) {
    this.a = Math.exp(-2 * Math.PI * hz / rate);
    this.hp = !!highpass;
    this.y = 0;
    this.x = 0;
  }
  OnePole.prototype.process = function (x) {
    if (this.hp) {
      var y = this.a * (this.y + x - this.x);
      this.x = x;
      this.y = y;
      return y;
    }
    this.y = x + this.a * (this.y - x);
    return this.y;
  };

  function NativeBus(outRate, nativeRate) {
    this.outRate = outRate;
    this.rate = nativeRate;
    this.step = nativeRate / outRate;
    this.pos = 0;
    this.hl = [0, 0, 0, 0];
    this.hr = [0, 0, 0, 0];
    this.out = [0, 0];
    this.voices = [];
    this.slots = [];
    this.l = 0;
    this.r = 0;
    this.fi = 0;
    this.fn = nativeRate / S.FRAME_RATE;
  }

  NativeBus.prototype.add = function (v, slot) {
    this.voices.push(v);
    this.slots.push(slot);
  };

  NativeBus.prototype.beginFrame = function (mix, n, peaks, mute) {
    this.mix = mix;
    this.peaks = peaks;
    this.mute = mute;
    this.fi = 0;
  };

  NativeBus.prototype.next = function () {
    this.pos += this.step;
    var hl = this.hl, hr = this.hr;
    while (this.pos >= 1) {
      this.pos -= 1;
      this.tick();
      this.fi++;
      hl[0] = hl[1]; hl[1] = hl[2]; hl[2] = hl[3]; hl[3] = this.l;
      hr[0] = hr[1]; hr[1] = hr[2]; hr[2] = hr[3]; hr[3] = this.r;
    }
    var t = this.pos;
    this.out[0] = hermite(hl, t);
    this.out[1] = hermite(hr, t);
    return this.out;
  };

  function hermite(h, t) {
    var c0 = h[1], c1 = 0.5 * (h[2] - h[0]);
    var c2 = h[0] - 2.5 * h[1] + 2 * h[2] - 0.5 * h[3];
    var c3 = 0.5 * (h[3] - h[0]) + 1.5 * (h[1] - h[2]);
    return ((c3 * t + c2) * t + c1) * t + c0;
  }

  NativeBus.prototype.meter = function (i, s) {
    var slot = this.slots[i];
    if (this.peaks) { var a = s < 0 ? -s : s; if (a > this.peaks[slot]) this.peaks[slot] = a; }
    return !(this.mute && this.mute[slot]);
  };

  NativeBus.prototype.gainL = function (i) {
    var slot = this.slots[i], m = this.mix;
    return m.gains[slot] * (m.stereo ? m.mixL[slot] : 1);
  };
  NativeBus.prototype.gainR = function (i) {
    var slot = this.slots[i], m = this.mix;
    return m.gains[slot] * (m.stereo ? m.mixR[slot] : 1);
  };

  function inherit(Child, Parent) {
    Child.prototype = Object.create(Parent.prototype);
    Child.prototype.constructor = Child;
  }


  var LOGSIN = new Int32Array(256);
  var EXPTAB = new Int32Array(256);
  (function () {
    for (var i = 0; i < 256; i++) {
      LOGSIN[i] = Math.round(-Math.log(Math.sin((i + 0.5) * Math.PI / 512)) / Math.LN2 * 256);
      EXPTAB[i] = Math.round(2047 * Math.pow(2, -i / 256));
    }
  })();

  var EG_INC = new Int8Array(64 * 8);
  (function () {
    var low = [[0, 1, 0, 1, 0, 1, 0, 1], [0, 1, 0, 1, 1, 1, 0, 1], [0, 1, 1, 1, 0, 1, 1, 1], [0, 1, 1, 1, 1, 1, 1, 1]];
    var high = [[1, 1, 1, 1, 1, 1, 1, 1], [1, 1, 1, 2, 1, 1, 1, 2], [1, 2, 1, 2, 1, 2, 1, 2], [1, 2, 2, 2, 1, 2, 2, 2]];
    for (var r = 0; r < 64; r++) {
      for (var c = 0; c < 8; c++) {
        var v;
        if (r < 2) v = 0;
        else if (r < 48) v = low[r & 3][c];
        else if (r < 60) v = high[r & 3][c] << ((r >> 2) - 12);
        else v = 8;
        EG_INC[r * 8 + c] = v;
      }
    }
  })();

  var DT_TAB = [
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 6, 6, 7, 8, 8, 8, 8],
    [1, 1, 1, 1, 2, 2, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 6, 6, 7, 8, 8, 9, 10, 11, 12, 13, 14, 16, 16, 16, 16],
    [2, 2, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 6, 6, 7, 8, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 20, 22, 22, 22, 22]
  ];

  var LFO_STEP = [108, 77, 71, 67, 62, 44, 8, 5];
  var LFO_HZ = [3.98, 5.56, 6.02, 6.37, 6.88, 9.63, 48.1, 72.2];
  var AMS_SHIFT = [8, 3, 1, 0];
  var FMS_CENTS = [0, 3.4, 6.7, 10, 14, 20, 40, 80];

  var ATTACK = 0, DECAY = 1, SUSTAIN = 2, RELEASE = 3, OFF = 4;

  function FMOp() {
    this.phase = 0;
    this.inc = 0;
    this.att = 1023;
    this.state = OFF;
    this.ar = 31; this.d1r = 0; this.d2r = 0; this.rr = 15; this.sl = 0; this.tl = 0;
    this.ks = 0; this.mul = 1; this.dt = 0; this.am = 0; this.ssg = 0;
    this.slv = 0;
    this.tlAdd = 0;
    this.tlTotal = 0;
    this.ssgInv = false;
  }

  FMOp.prototype.setParams = function (p) {
    this.ar = p.ar & 31; this.d1r = p.d1r & 31; this.d2r = p.d2r & 31; this.rr = p.rr & 15;
    this.sl = p.sl & 15; this.tl = p.tl & 127; this.ks = p.ks & 3; this.mul = p.mul & 15;
    this.dt = p.dt & 7; this.am = p.am ? 1 : 0; this.ssg = p.ssg & 15;
    this.slv = this.sl === 15 ? 992 : this.sl << 5;
    this.updateTl();
  };

  FMOp.prototype.updateTl = function () {
    var t = this.tl + this.tlAdd;
    this.tlTotal = (t > 127 ? 127 : t) << 3;
  };

  FMOp.prototype.calcInc = function (fnum, block, kc) {
    var base = (fnum << block) >> 1;
    var d = DT_TAB[this.dt & 3][kc];
    if (this.dt & 4) base -= d; else base += d;
    base &= 0x1FFFF;
    this.inc = (this.mul === 0 ? base >> 1 : base * this.mul) & 0xFFFFF;
  };

  FMOp.prototype.keyOn = function (kc) {
    this.phase = 0;
    this.ssgInv = false;
    this.state = ATTACK;
    if (this.rate(this.ar, kc) >= 62) { this.att = 0; this.state = DECAY; }
  };

  FMOp.prototype.keyOff = function () {
    if (this.state === OFF) return;
    if (this.ssg & 8 && this.ssgInv) this.att = (0x200 - this.att) & 0x3FF;
    this.ssgInv = false;
    this.state = RELEASE;
  };

  FMOp.prototype.rate = function (R, kc) {
    if (R === 0) return 0;
    var r = 2 * R + (kc >> (3 - this.ks));
    return r > 63 ? 63 : r;
  };

  FMOp.prototype.egStep = function (counter, kc) {
    var st = this.state;
    if (st === OFF) return;
    var ssg = this.ssg & 8;
    if (ssg && st !== ATTACK && this.att >= 0x200) this.ssgLoop(kc);
    st = this.state;
    if (st === DECAY && this.att >= this.slv) { this.state = st = SUSTAIN; }
    var R = st === ATTACK ? this.ar : st === DECAY ? this.d1r : st === SUSTAIN ? this.d2r : this.rr * 2 + 1;
    var rate = this.rate(R, kc);
    if (rate === 0) return;
    var shift = 11 - (rate >> 2);
    if (shift < 0) shift = 0;
    if ((counter & ((1 << shift) - 1)) !== 0) return;
    var inc = EG_INC[rate * 8 + ((counter >> shift) & 7)];
    if (st === ATTACK) {
      if (rate >= 62) this.att = 0;
      else this.att += ((~this.att) * inc) >> 4;
      if (this.att <= 0) { this.att = 0; this.state = DECAY; }
      return;
    }
    if (ssg) {
      if (this.att < 0x200) this.att += inc * 4;
      if (this.att > 0x3FF) this.att = 0x3FF;
    } else {
      this.att += inc;
      if (this.att > 1023) this.att = 1023;
    }
    if (st === DECAY && this.att >= this.slv) this.state = SUSTAIN;
    if (st === RELEASE && this.att >= 1023) this.state = OFF;
  };

  FMOp.prototype.ssgLoop = function (kc) {
    var ssg = this.ssg;
    if (this.state === RELEASE) { this.att = 0x3FF; return; }
    if (ssg & 1) {
      if (ssg & 2) this.ssgInv = !this.ssgInv && !(ssg & 4) ? true : this.ssgInv;
      this.att = this.ssgInv ? 0 : 0x3FF;
      if (!(ssg & 2)) this.att = 0x3FF;
      return;
    }
    if (ssg & 2) this.ssgInv = !this.ssgInv;
    else this.phase = 0;
    this.state = ATTACK;
    if (this.rate(this.ar, kc) >= 62) { this.att = 0; this.state = DECAY; } else this.att = 0x3FF;
  };

  FMOp.prototype.output = function (mod, amAtt) {
    var att = this.att;
    if (this.ssg & 8 && (this.ssgInv !== !!(this.ssg & 4)) && this.state !== RELEASE && this.state !== OFF) att = (0x200 - att) & 0x3FF;
    var total = att + this.tlTotal + (this.am ? amAtt : 0);
    if (total >= 1023) return 0;
    var idx = ((this.phase >> 10) + mod) & 1023;
    var q = idx & 255;
    if (idx & 256) q = 255 - q;
    var level = LOGSIN[q] + (total << 2);
    if (level >= 3328) return 0;
    var out = (EXPTAB[level & 255] << 2) >> (level >> 8);
    return (idx & 512) ? -out : out;
  };

  function FMChannel() {
    this.ops = [new FMOp(), new FMOp(), new FMOp(), new FMOp()];
    this.alg = 0;
    this.fb = 0;
    this.ams = 0;
    this.fms = 0;
    this.fnum = 0;
    this.block = 0;
    this.kc = 0;
    this.o1a = 0;
    this.o1b = 0;
    this.memValue = 0;
    this.l = true;
    this.r = true;
    this.pmFactor = 1;
    this.freqHz = 0;
  }

  FMChannel.prototype.setPatch = function (fm) {
    this.alg = fm.alg & 7;
    this.fb = fm.fb & 7;
    this.ams = fm.ams & 3;
    this.fms = fm.fms & 7;
    for (var i = 0; i < 4; i++) this.ops[i].setParams(fm.ops[i]);
    this.updateInc();
  };

  FMChannel.prototype.setFrequency = function (hz, rate) {
    this.freqHz = hz;
    var f = hz * this.pmFactor;
    var block = 0, fnum = f * 2097152 / rate;
    while (fnum >= 2048 && block < 7) { fnum /= 2; block++; }
    fnum = clamp(Math.round(fnum), 0, 2047);
    if (fnum !== this.fnum || block !== this.block) {
      this.fnum = fnum;
      this.block = block;
      var b10 = (fnum >> 10) & 1, b9 = (fnum >> 9) & 1, b8 = (fnum >> 8) & 1, b7 = (fnum >> 7) & 1;
      var n3 = (b10 & (b9 | b8 | b7)) | ((b10 ^ 1) & b9 & b8 & b7);
      this.kc = (block << 2) | (b10 << 1) | n3;
      this.updateInc();
    }
  };

  FMChannel.prototype.updateInc = function () {
    for (var i = 0; i < 4; i++) this.ops[i].calcInc(this.fnum, this.block, this.kc);
  };

  FMChannel.prototype.keyOn = function () {
    for (var i = 0; i < 4; i++) this.ops[i].keyOn(this.kc);
  };

  FMChannel.prototype.keyOff = function () {
    for (var i = 0; i < 4; i++) this.ops[i].keyOff();
  };

  var CARRIERS = [8, 8, 8, 8, 10, 14, 14, 15];

  FMChannel.prototype.silent = function () {
    var mask = CARRIERS[this.alg];
    for (var i = 0; i < 4; i++) if ((mask >> i) & 1 && this.ops[i].state !== OFF && this.ops[i].att < 1023) return false;
    return true;
  };

  FMChannel.prototype.clock = function (am) {
    var o = this.ops;
    var fbSum = this.o1a + this.o1b;
    this.o1a = this.o1b;
    var o1 = this.o1a;
    this.o1b = o[0].output(this.fb ? fbSum >> (10 - this.fb) : 0, am);
    var m2 = 0, c1 = 0, c2 = 0, mem = 0, out = 0;
    var alg = this.alg;
    if (alg <= 2 || alg === 5) m2 = this.memValue;
    else if (alg === 3) c2 = this.memValue;
    switch (alg) {
      case 0: case 3: case 4: case 6: c1 = o1; break;
      case 1: mem = o1; break;
      case 2: c2 += o1; break;
      case 5: mem = o1; c1 = o1; c2 = o1; break;
      case 7: out = o1; break;
    }
    var o3 = o[2].output(m2 >> 1, am);
    if (alg <= 4) c2 += o3; else out += o3;
    var o2 = o[1].output(c1 >> 1, am);
    if (alg <= 3) mem += o2; else out += o2;
    out += o[3].output(c2 >> 1, am);
    this.memValue = mem;
    for (var i = 0; i < 4; i++) o[i].phase = (o[i].phase + o[i].inc) & 0xFFFFF;
    return out > 8191 ? 8191 : (out < -8192 ? -8192 : out);
  };

  var VOL_STEP = (Math.log(132) - Math.log(5)) / 15;
  function volumeToTl(v15) {
    if (v15 >= 15) return 0;
    if (v15 <= 0) return 127;
    return clamp(Math.round(Math.exp(Math.log(5) + (15 - v15) * VOL_STEP) - 5), 0, 127);
  }


  function makeOp(o) {
    o = o || {};
    return {
      ar: o.ar === undefined ? 31 : o.ar, d1r: o.d1r || 0, d2r: o.d2r || 0, rr: o.rr === undefined ? 7 : o.rr,
      sl: o.sl || 0, tl: o.tl === undefined ? 0 : o.tl, ks: o.ks || 0, mul: o.mul === undefined ? 1 : o.mul,
      dt: o.dt || 0, am: o.am ? 1 : 0, ssg: o.ssg || 0
    };
  }

  function makeFm(o) {
    o = o || {};
    var ops = o.ops || [];
    return {
      alg: o.alg || 0, fb: o.fb || 0, ams: o.ams || 0, fms: o.fms || 0, lfo: o.lfo || 0,
      lr: o.lr === undefined ? 3 : o.lr,
      ops: [makeOp(ops[0]), makeOp(ops[1]), makeOp(ops[2]), makeOp(ops[3])]
    };
  }

  function fmFromRegs(r) {
    var fm = makeFm();
    fm.alg = r[0] & 7;
    fm.fb = (r[0] >> 3) & 7;
    fm.lr = (r[1] >> 6) & 3;
    fm.ams = (r[1] >> 4) & 3;
    fm.fms = r[1] & 7;
    for (var y = 0; y < 4; y++) {
      var b = 2 + y * 7, op = fm.ops[y];
      op.dt = (r[b] >> 4) & 7;
      op.mul = r[b] & 15;
      op.tl = r[b + 1] & 127;
      op.ks = (r[b + 2] >> 6) & 3;
      op.ar = r[b + 2] & 31;
      op.am = (r[b + 3] >> 7) & 1;
      op.d1r = r[b + 3] & 31;
      op.d2r = r[b + 4] & 31;
      op.sl = (r[b + 5] >> 4) & 15;
      op.rr = r[b + 5] & 15;
      op.ssg = r[b + 6] & 15;
    }
    fm.lfo = (r[30] || 0) & 255;
    return fm;
  }

  function fmToRegs(fm) {
    var r = [];
    r.push(((fm.fb & 7) << 3) | (fm.alg & 7));
    r.push(((fm.lr & 3) << 6) | ((fm.ams & 3) << 4) | (fm.fms & 7));
    for (var y = 0; y < 4; y++) {
      var op = fm.ops[y];
      r.push(((op.dt & 7) << 4) | (op.mul & 15));
      r.push(op.tl & 127);
      r.push(((op.ks & 3) << 6) | (op.ar & 31));
      r.push(((op.am ? 1 : 0) << 7) | (op.d1r & 31));
      r.push(op.d2r & 31);
      r.push(((op.sl & 15) << 4) | (op.rr & 15));
      r.push(op.ssg & 15);
    }
    r.push((fm.lfo || 0) & 255);
    return r;
  }


  function OPNBus(outRate, clock, model, opts) {
    NativeBus.call(this, outRate, clock / 144);
    this.clockHz = clock;
    this.model = model;
    this.egCounter = 0;
    this.egDiv = 0;
    this.lfoOn = false;
    this.lfoSpeed = 0;
    this.lfoCnt = 0;
    this.lfoDiv = 0;
    this.amAtt = 0;
    this.pmStep = 0;
    this.pitchDiv = 0;
    var song = opts && opts.song;
    var warm = song && song.genesisFilter === "model1";
    this.dcL = new OnePole(this.rate, 20, true);
    this.dcR = new OnePole(this.rate, 20, true);
    this.lpL = warm ? new OnePole(this.rate, 3390, false) : null;
    this.lpR = warm ? new OnePole(this.rate, 3390, false) : null;
    this.ladder = model === "ym2612" && !(song && song.genesisChip === "ym3438");
  }
  inherit(OPNBus, NativeBus);

  OPNBus.prototype.add = function (v, slot) {
    NativeBus.prototype.add.call(this, v, slot);
    v.fmch = new FMChannel();
    v.fmBus = this;
  };

  OPNBus.prototype.setLfo = function (reg) {
    if (!(reg & 8)) { this.lfoOn = false; this.lfoCnt = 0; this.amAtt = 0; this.pmStep = 0; return; }
    this.lfoOn = true;
    this.lfoSpeed = reg & 7;
  };

  OPNBus.prototype.tick = function () {
    if (this.lfoOn) {
      if (++this.lfoDiv >= LFO_STEP[this.lfoSpeed]) {
        this.lfoDiv = 0;
        this.lfoCnt = (this.lfoCnt + 1) & 127;
        var c = this.lfoCnt;
        this.amAtt = c < 64 ? (c ^ 63) * 2 : (c & 63) * 2;
        this.pmStep = Math.round(Math.sin((c >> 2) / 32 * Math.PI * 2) * 7);
      }
    }
    var egTick = false;
    if (++this.egDiv >= 3) { this.egDiv = 0; this.egCounter = (this.egCounter + 1) & 4095; egTick = true; }
    var pitchTick = false;
    if (++this.pitchDiv >= 32) { this.pitchDiv = 0; pitchTick = true; }

    var L = 0, R = 0, voices = this.voices;
    var frac = this.fi / this.fn;
    for (var i = 0; i < voices.length; i++) {
      var v = voices[i], ch = v.fmch;
      if (v.dac) {
        var ds = v.active ? this.dacSample(v) : 0;
        var dv = this.dacOut(ds);
        if (!this.meter(i, dv * this.gainL(i))) continue;
        if (ch.l) L += dv * this.gainL(i);
        if (ch.r) R += dv * this.gainR(i);
        continue;
      }
      if (egTick) for (var k = 0; k < 4; k++) ch.ops[k].egStep(this.egCounter, ch.kc);
      if (!v.active && ch.silent()) { this.meter(i, 0); continue; }
      if (pitchTick && v.active && v.instrument) {
        var pm = 1;
        if (this.lfoOn && ch.fms) pm = Math.pow(2, FMS_CENTS[ch.fms] * this.pmStep / 7 / 1200);
        ch.pmFactor = pm;
        ch.setFrequency(S.noteFrequency(v.currentPitch(frac)), this.rate);
      }
      var am = this.lfoOn && ch.ams ? this.amAtt >> AMS_SHIFT[ch.ams] : 0;
      var s = ch.clock(am);
      var out = this.dacOut(s);
      var gl = this.gainL(i);
      if (!this.meter(i, out * gl)) continue;
      if (ch.l) L += out * gl;
      if (ch.r) R += out * this.gainR(i);
    }
    if (this.lpL) { L = this.lpL.process(L); R = this.lpR.process(R); }
    this.l = this.dcL.process(L);
    this.r = this.dcR.process(R);
  };

  OPNBus.prototype.dacOut = function (s) {
    var v9 = s >> 5;
    if (this.ladder && v9 >= 0) v9 += 1;
    return v9 / 256;
  };

  OPNBus.prototype.dacSample = function (v) {
    var d = v.dac;
    if (!d || !d.pcm) return 0;
    var data = d.pcm.data, i = Math.floor(d.pos);
    var end = d.pcm.loopEnd > 0 ? Math.min(d.pcm.loopEnd, data.length) : data.length;
    if (i >= end) {
      if (d.pcm.loopStart >= 0 && d.pcm.loopEnd > d.pcm.loopStart) { d.pos = d.pcm.loopStart + (d.pos - end); i = Math.floor(d.pos); }
      else { v.active = false; return 0; }
    }
    d.pos += d.step;
    var x = Math.round(clamp(data[i], -1, 1) * 127) * d.vol;
    return Math.round(x) << 6;
  };


  function loadFmPatch(v) {
    var inst = v.instrument, ch = v.fmch;
    if (!inst || !ch) return;
    var fm = inst.fm || (inst.fm = makeFm(DEFAULT_FM));
    ch.setPatch(fm);
    var lr = v.panForced ? v.panForced : (fm.lr === undefined ? 3 : fm.lr);
    ch.l = !!(lr & 2);
    ch.r = !!(lr & 1);
    if (v.fmBus && fm.lfo !== undefined) v.fmBus.setLfo(fm.lfo);
    v.fmLoaded = inst;
  }

  function fmVolume(v) {
    var ch = v.fmch;
    if (!ch || !v.instrument) return;
    var vol = v.currentVolume();
    var add = volumeToTl(vol * 15);
    var mask = CARRIERS[ch.alg];
    for (var i = 0; i < 4; i++) {
      var op = ch.ops[i];
      var a = (mask >> i) & 1 ? add : 0;
      if (op.tlAdd !== a) { op.tlAdd = a; op.updateTl(); }
    }
  }

  function fmPanBits(p) { return p < -21 ? 2 : (p > 21 ? 1 : 3); }

  var FM_KIND = {
    gain: 1.905,
    init: function (v) { v.fmch = null; },
    noteOn: function (v, restart) {
      var inst = v.instrument;
      if (inst && inst.type === "sample" && v.canDac) {
        startDac(v);
        return;
      }
      v.dac = null;
      if (!v.fmch) return;
      if (restart || v.fmLoaded !== inst) loadFmPatch(v);
      v.fmch.setFrequency(S.noteFrequency(v.currentPitch(0)), v.fmBus ? v.fmBus.rate : 53267);
      fmVolume(v);
      if (restart) v.fmch.keyOn();
    },
    noteOff: function (v) {
      v.released = true;
      v.releaseTick = 0;
      if (v.fmch && !v.dac) v.fmch.keyOff();
      return true;
    },
    cut: function (v) {
      if (v.fmch) {
        v.fmch.keyOff();
        for (var i = 0; i < 4; i++) { v.fmch.ops[i].att = 1023; v.fmch.ops[i].state = OFF; }
      }
      v.dac = null;
    },
    frame: function (v) {
      if (v.dac) {
        v.dac.vol = v.currentVolume();
        if (v.envelopeDone()) v.active = false;
        return;
      }
      fmVolume(v);
      if (v.released && v.fmch && v.fmch.silent()) v.active = false;
    },
    pan: function (v) {
      v.panL = 1; v.panR = 1;
      v.panForced = fmPanBits(v.pan);
      if (v.fmch) { v.fmch.l = !!(v.panForced & 2); v.fmch.r = !!(v.panForced & 1); }
    }
  };

  function startDac(v) {
    var plan = samplePlan(v, v.note);
    if (!plan) { v.dac = null; return; }
    var rate = v.fmBus ? v.fmBus.rate : 53267;
    var pitch = plan.fixed ? 0 : (v.note - plan.root);
    v.dac = { pcm: plan.pcm, pos: 0, step: plan.pcm.rate * Math.pow(2, pitch / 12) / rate, vol: v.currentVolume() };
    if (v.fmch) {
      var lr = v.panForced || 3;
      v.fmch.l = !!(lr & 2);
      v.fmch.r = !!(lr & 1);
    }
  }

  var DEFAULT_FM = {
    alg: 4, fb: 5, lr: 3,
    ops: [
      { ar: 31, d1r: 8, d2r: 2, rr: 7, sl: 2, tl: 30, mul: 1, dt: 3 },
      { ar: 31, d1r: 6, d2r: 2, rr: 7, sl: 2, tl: 0, mul: 1, dt: 3 },
      { ar: 31, d1r: 8, d2r: 2, rr: 7, sl: 2, tl: 36, mul: 2, dt: 7 },
      { ar: 31, d1r: 6, d2r: 2, rr: 7, sl: 2, tl: 2, mul: 1, dt: 7 }
    ]
  };

  var YM_CLOCK = 7670453;
  var EPSM_CLOCK = 8000000;

  function GenesisBus(outRate, opts) { OPNBus.call(this, outRate, YM_CLOCK, "ym2612", opts); }
  inherit(GenesisBus, OPNBus);
  GenesisBus.prototype.add = function (v, slot) {
    OPNBus.prototype.add.call(this, v, slot);
    v.canDac = v.channel === "ym6";
  };

  function EpsmBus(outRate, opts) { OPNBus.call(this, outRate, EPSM_CLOCK, "ym2608", opts); }
  inherit(EpsmBus, OPNBus);

  S.registerBus("ym2612", GenesisBus);
  S.registerBus("epsm", EpsmBus);
  S.registerKind("opn", Object.assign({}, FM_KIND, { bus: "ym2612" }));
  S.registerKind("opna", Object.assign({}, FM_KIND, { bus: "epsm" }));


  var SN_CLOCK = 3579545;

  function snAmp(v15) {
    var s = Math.round(v15);
    return s <= 0 ? 0 : Math.pow(10, -(15 - s) * 2 / 20);
  }

  S.registerKind("sn", {
    gain: 0.42,
    sample: function (v, rate, frac) {
      var vol = v.currentVolume() * 15;
      var amp = snAmp(vol);
      if (amp <= 0) return 0;
      var f = S.noteFrequency(v.currentPitch(frac));
      var period = clamp(Math.round(SN_CLOCK / (32 * f)), 1, 1023);
      var dt = SN_CLOCK / (32 * period) / rate;
      if (dt >= 0.5) return 0;
      return v.pulseSample(0.5, dt) * amp;
    },
    frame: function (v) { if (v.envelopeDone()) v.active = false; }
  });

  S.registerKind("snnoise", {
    gain: 0.4,
    init: function (v) { v.lfsr = 0x8000; v.ncount = 0; },
    noteOn: function (v, restart) { if (restart) v.lfsr = 0x8000; },
    sample: function (v, rate, frac) {
      var inst = v.instrument;
      var vol = v.currentVolume() * 15;
      var amp = snAmp(vol);
      if (amp <= 0) return 0;
      var t = v.released ? v.releaseTick : v.tick;
      var periodic = inst.noiseMode === 1;
      var dutyEnv = inst.duty && inst.duty.values.length ? S.envelopeValue(inst.duty, t, v.released, -1) : -1;
      if (v.dutyOverride >= 0) periodic = (v.dutyOverride & 1) === 1;
      else if (dutyEnv >= 0 && inst.noiseTracksNote) periodic = (dutyEnv & 1) === 1;
      var f = S.noteFrequency(v.currentPitch(frac)) * 16;
      f = Math.min(f, SN_CLOCK / 16);
      v.ncount += f / rate;
      var steps = Math.floor(v.ncount);
      if (steps > 64) steps = 64;
      v.ncount -= Math.floor(v.ncount);
      for (var i = 0; i < steps; i++) {
        var fb = periodic ? (v.lfsr & 1) : ((v.lfsr & 1) ^ ((v.lfsr >> 3) & 1));
        v.lfsr = (v.lfsr >> 1) | (fb << 15);
      }
      return ((v.lfsr & 1) ? 1 : -1) * amp;
    },
    frame: function (v) { if (v.envelopeDone()) v.active = false; }
  });


  var RHYTHM_NAMES = ["bass drum", "snare", "top cymbal", "hi-hat", "tom", "rim shot"];
  var rhythmCache = null;

  function rhythmSounds() {
    if (rhythmCache) return rhythmCache;
    var rate = 18518, out = [];
    var seed = 22222;
    function noise() { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x3fffffff - 1; }
    function make(sec, fn) {
      var n = Math.floor(sec * rate), a = new Float32Array(n), ph = 0;
      for (var i = 0; i < n; i++) { var r = fn(i / rate, ph); a[i] = r[0]; ph = r[1]; }
      return a;
    }
    out.push(make(0.3, function (t, ph) { ph += (48 + 110 * Math.exp(-t * 35)) / rate; return [Math.sin(ph * 6.2832) * Math.exp(-t * 11) + noise() * 0.3 * Math.exp(-t * 120), ph]; }));
    out.push(make(0.25, function (t, ph) { ph += 205 / rate; return [Math.sin(ph * 6.2832) * 0.55 * Math.exp(-t * 28) + noise() * 0.8 * Math.exp(-t * 14), ph]; }));
    var hp = 0, prev = 0;
    out.push(make(0.8, function (t, ph) { var x = noise(); hp = 0.9 * (hp + x - prev); prev = x; ph += 1; return [hp * 0.7 * Math.exp(-t * 4) * (1 + 0.3 * Math.sin(t * 900)), ph]; }));
    var hp2 = 0, prev2 = 0;
    out.push(make(0.12, function (t, ph) { var x = noise(); hp2 = 0.85 * (hp2 + x - prev2); prev2 = x; return [hp2 * Math.exp(-t * 35), ph]; }));
    out.push(make(0.35, function (t, ph) { ph += (120 + 60 * Math.exp(-t * 18)) / rate; return [Math.sin(ph * 6.2832) * Math.exp(-t * 9), ph]; }));
    out.push(make(0.08, function (t, ph) { ph += 1650 / rate; return [(Math.sin(ph * 6.2832) * 0.7 + noise() * 0.3) * Math.exp(-t * 60), ph]; }));
    rhythmCache = out.map(function (a) { return { data: adpcmRoundTrip(a), rate: rate }; });
    return rhythmCache;
  }

  var ADPCM_STEPS = [16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66, 73, 80, 88, 97, 107, 118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449, 494, 544, 598, 658, 724, 796, 876, 963, 1060, 1166, 1282, 1411, 1552];
  var ADPCM_ADJ = [-1, -1, -1, -1, 2, 5, 7, 9];
  function adpcmRoundTrip(a) {
    var out = new Float32Array(a.length), acc = 0, idx = 0;
    for (var i = 0; i < a.length; i++) {
      var target = Math.round(clamp(a[i], -1, 1) * 2047);
      var step = ADPCM_STEPS[idx], diff = target - acc, code = 0;
      if (diff < 0) { code = 8; diff = -diff; }
      var q = Math.min(7, Math.floor(diff * 4 / step));
      code |= q;
      var d = ((2 * (q & 7) + 1) * step) >> 3;
      acc += (code & 8) ? -d : d;
      acc = clamp(acc, -2048, 2047);
      idx = clamp(idx + ADPCM_ADJ[q], 0, 48);
      out[i] = acc / 2048;
    }
    return out;
  }

  S.registerKind("rhythm", {
    gain: 2.4,
    init: function (v) { v.rpos = 0; v.rsound = parseInt(String(v.channel).replace(/\D/g, ""), 10) - 1 || 0; },
    noteOn: function (v, restart) { if (restart) v.rpos = 0; },
    sample: function (v, rate) {
      var snd = rhythmSounds()[clamp(v.rsound, 0, 5)];
      var i = Math.floor(v.rpos);
      if (i >= snd.data.length) { v.active = false; return 0; }
      v.rpos += snd.rate / rate;
      var vol = v.currentVolume() * 31;
      var amp = vol <= 0 ? 0 : Math.pow(10, -(31 - vol) * 0.75 / 20);
      return snd.data[i] * amp;
    },
    frame: function (v) { if (v.envelopeDone()) v.active = false; },
    pan: function (v) { var b = fmPanBits(v.pan); v.panL = b & 2 ? 1 : 0; v.panR = b & 1 ? 1 : 0; }
  });


  var SNES_RATE = 32000;
  var SNES_RATES = [0, 2048, 1536, 1280, 1024, 768, 640, 512, 384, 320, 256, 192, 160, 128, 96, 80,
    64, 48, 40, 32, 24, 20, 16, 12, 10, 8, 6, 5, 4, 3, 2, 1];

  var GAUSS = new Float32Array(256 * 4);
  (function () {
    var k = 1.255;
    for (var i = 0; i < 256; i++) {
      var f = i / 256, d = [1 + f, f, 1 - f, 2 - f], sum = 0, w = [];
      for (var j = 0; j < 4; j++) { w[j] = Math.exp(-d[j] * d[j] * k); sum += w[j]; }
      for (j = 0; j < 4; j++) GAUSS[i * 4 + j] = w[j] / sum * 0.9995;
    }
  })();


  function brrDecodeBlock(block, p1, p2, out, at) {
    var hdr = block[0], shift = hdr >> 4, filter = (hdr >> 2) & 3;
    for (var i = 0; i < 16; i++) {
      var byte = block[1 + (i >> 1)];
      var nib = (i & 1) ? byte & 15 : byte >> 4;
      if (nib >= 8) nib -= 16;
      var s = shift <= 12 ? (nib << shift) >> 1 : (nib < 0 ? -2048 : 0);
      if (filter === 1) s += p1 + ((-p1) >> 4);
      else if (filter === 2) s += (p1 << 1) + ((-((p1 << 1) + p1)) >> 5) - p2 + (p2 >> 4);
      else if (filter === 3) s += (p1 << 1) + ((-(p1 + (p1 << 2) + (p1 << 3))) >> 6) - p2 + (((p2 << 1) + p2) >> 4);
      s = clamp(s, -32768, 32767);
      s = ((s << 17) >> 16) >> 1;
      out[at + i] = s;
      p2 = p1;
      p1 = s;
    }
    return [p1, p2];
  }

  function brrEncode(pcm) {
    var data = pcm.data;
    var loop = pcm.loopStart >= 0 && pcm.loopEnd > pcm.loopStart;
    var src = data, loopBlock = -1;
    var n = data.length;
    if (loop) {
      var len = pcm.loopEnd - pcm.loopStart;
      var blocksLen = Math.max(1, Math.round(len / 16));
      var start = Math.max(0, pcm.loopEnd - blocksLen * 16);
      var pad = (16 - (start % 16)) % 16;
      src = new Float32Array(pad + pcm.loopEnd);
      src.set(data.subarray(0, pcm.loopEnd), pad);
      loopBlock = (start + pad) / 16;
      n = src.length;
    }
    var blocks = Math.max(1, Math.ceil(n / 16));
    var bytes = new Uint8Array(blocks * 9);
    var p1 = 0, p2 = 0;
    var tmp = new Int16Array(16), bestOut = new Int16Array(16);
    for (var b = 0; b < blocks; b++) {
      var target = new Float32Array(16);
      for (var i = 0; i < 16; i++) target[i] = (src[b * 16 + i] || 0) * 16383;
      var best = null, bestErr = Infinity, bestP = null;
      var filters = (b === 0 || b === loopBlock) ? [0] : [0, 1, 2, 3];
      for (var fi = 0; fi < filters.length; fi++) {
        for (var sh = 0; sh <= 12; sh++) {
          var blk = new Uint8Array(9);
          blk[0] = (sh << 4) | (filters[fi] << 2);
          var q1 = p1, q2 = p2, err = 0;
          for (var k = 0; k < 16; k++) {
            var f = filters[fi], pred;
            if (f === 0) pred = 0;
            else if (f === 1) pred = q1 + ((-q1) >> 4);
            else if (f === 2) pred = (q1 << 1) + ((-((q1 << 1) + q1)) >> 5) - q2 + (q2 >> 4);
            else pred = (q1 << 1) + ((-(q1 + (q1 << 2) + (q1 << 3))) >> 6) - q2 + (((q2 << 1) + q2) >> 4);
            var want = target[k] - pred;
            var nib = clamp(Math.round(want * 2 / (1 << sh)), -8, 7);
            var s = clamp(((nib << sh) >> 1) + pred, -32768, 32767);
            s = ((s << 17) >> 16) >> 1;
            var e = s - target[k];
            err += e * e;
            tmp[k] = s;
            blk[1 + (k >> 1)] |= (k & 1) ? (nib & 15) : ((nib & 15) << 4);
            q2 = q1;
            q1 = s;
          }
          if (err < bestErr) { bestErr = err; best = blk; bestP = [q1, q2]; bestOut.set(tmp); }
        }
      }
      if (b === blocks - 1) best[0] |= 1 | (loop ? 2 : 0);
      bytes.set(best, b * 9);
      p1 = bestP[0];
      p2 = bestP[1];
    }
    return { bytes: bytes, loopBlock: loopBlock };
  }

  var brrCache = {};
  function brrFor(pcm) {
    var key = pcm.key + "@" + pcm.loopStart + ":" + pcm.loopEnd + ":" + pcm.data.length;
    if (brrCache[key]) return brrCache[key];
    var enc = brrEncode(pcm);
    var nb = enc.bytes.length / 9;
    var first = new Int16Array(nb * 16);
    var h = [0, 0];
    for (var b = 0; b < nb; b++) h = brrDecodeBlock(enc.bytes.subarray(b * 9, b * 9 + 9), h[0], h[1], first, b * 16);
    var loop = null;
    if (enc.loopBlock >= 0) {
      var lb = nb - enc.loopBlock;
      loop = new Int16Array(lb * 16);
      var h2 = h;
      for (b = 0; b < lb; b++) h2 = brrDecodeBlock(enc.bytes.subarray((enc.loopBlock + b) * 9, (enc.loopBlock + b) * 9 + 9), h2[0], h2[1], loop, b * 16);
    }
    return (brrCache[key] = { first: first, loop: loop, loopStart: enc.loopBlock * 16, bytes: enc.bytes, rate: pcm.rate });
  }

  function SnesBus(outRate, opts) {
    NativeBus.call(this, outRate, SNES_RATE);
    var song = (opts && opts.song) || {};
    var e = song.snesEcho || (opts && opts.sfx && opts.sfx.snesEcho) || {};
    this.echoOn = !!e.on;
    this.edl = clamp(e.delay === undefined ? 5 : e.delay, 0, 15);
    this.efb = clamp(e.feedback === undefined ? 70 : e.feedback, -128, 127);
    this.evl = clamp(e.volL === undefined ? 40 : e.volL, -128, 127);
    this.evr = clamp(e.volR === undefined ? 40 : e.volR, -128, 127);
    this.fir = (e.fir && e.fir.length === 8 ? e.fir : [127, 0, 0, 0, 0, 0, 0, 0]).map(function (x) { return clamp(x | 0, -128, 127); });
    var len = Math.max(1, this.edl * 512);
    this.ebufL = new Int16Array(len);
    this.ebufR = new Int16Array(len);
    this.epos = 0;
    this.firL = new Int16Array(8);
    this.firR = new Int16Array(8);
    this.firPos = 0;
    this.noiseRate = clamp(song.snesNoise === undefined ? 24 : song.snesNoise, 0, 31);
    this.noise = 0x4000;
    this.noiseCnt = 0;
    this.envCounter = 0;
    this.lastOut = 0;
  }
  inherit(SnesBus, NativeBus);

  SnesBus.prototype.add = function (v, slot) {
    NativeBus.prototype.add.call(this, v, slot);
    v.snes = { env: 0, mode: RELEASE, pos: 0, counter: 0, brr: null, hist: [0, 0, 0, 0], out: 0, envCount: 0 };
  };

  SnesBus.prototype.tick = function () {
    if (this.noiseRate && ++this.noiseCnt >= SNES_RATES[this.noiseRate]) {
      this.noiseCnt = 0;
      var fb = (this.noise & 1) ^ ((this.noise >> 1) & 1);
      this.noise = (this.noise >> 1) | (fb << 14);
    }
    var noiseVal = ((this.noise << 17) >> 16) & ~1;
    var L = 0, R = 0, EL = 0, ER = 0, voices = this.voices, prevOut = 0;
    for (var i = 0; i < voices.length; i++) {
      var v = voices[i], st = v.snes;
      if (!st || (!v.active && st.env <= 0)) { this.meter(i, 0); prevOut = 0; st && (st.out = 0); continue; }
      this.envStep(v, st);
      var smp = this.voiceSample(v, st, noiseVal, prevOut);
      st.out = smp;
      prevOut = smp;
      var vl = st.volL, vr = st.volR;
      var ol = (smp * vl) >> 7, or = (smp * vr) >> 7;
      var gl = this.gainL(i), gr = this.gainR(i);
      if (!this.meter(i, (ol / 32768) * gl)) continue;
      L += ol * gl;
      R += or * gr;
      if (st.echo) { EL += ol * gl; ER += or * gr; }
    }
    if (this.echoOn && this.edl > 0) {
      var p = this.epos, fp = this.firPos = (this.firPos + 1) & 7;
      this.firL[fp] = this.ebufL[p] >> 1;
      this.firR[fp] = this.ebufR[p] >> 1;
      var fl = 0, fr = 0;
      for (var k = 0; k < 8; k++) {
        var idx = (fp + 1 + k) & 7;
        fl += (this.firL[idx] * this.fir[k]) >> 6;
        fr += (this.firR[idx] * this.fir[k]) >> 6;
      }
      fl = clamp(fl, -32768, 32767);
      fr = clamp(fr, -32768, 32767);
      L += (fl * this.evl) >> 7;
      R += (fr * this.evr) >> 7;
      this.ebufL[p] = clamp(EL + ((fl * this.efb) >> 7), -32768, 32767) & ~1;
      this.ebufR[p] = clamp(ER + ((fr * this.efb) >> 7), -32768, 32767) & ~1;
      this.epos = (p + 1) % this.ebufL.length;
    }
    this.l = clamp(L, -32768, 32767) / 32768;
    this.r = clamp(R, -32768, 32767) / 32768;
  };

  SnesBus.prototype.envStep = function (v, st) {
    if (st.mode === RELEASE) {
      st.env -= 8;
      if (st.env <= 0) { st.env = 0; if (v.released) v.active = false; }
      return;
    }
    var a = st.adsr, rate, step;
    if (a) {
      if (st.mode === ATTACK) rate = a.ar * 2 + 1;
      else if (st.mode === DECAY) rate = a.dr * 2 + 16;
      else rate = a.sr;
    } else {
      rate = 31;
    }
    if (rate === 0) return;
    if (++st.envCount < SNES_RATES[rate]) return;
    st.envCount = 0;
    if (st.mode === ATTACK) {
      st.env += rate === 31 ? 1024 : 32;
      if (st.env >= 0x7E0) { st.env = Math.min(st.env, 0x7FF); st.mode = DECAY; }
    } else {
      st.env -= ((st.env - 1) >> 8) + 1;
      if (st.env < 0) st.env = 0;
      if (st.mode === DECAY && (st.env >> 8) === (a ? a.sl : 7)) st.mode = SUSTAIN;
    }
  };

  SnesBus.prototype.voiceSample = function (v, st, noiseVal, prevOut) {
    var s;
    if (st.noise) s = noiseVal;
    else {
      var b = st.brr;
      if (!b) return 0;
      var pitch = st.pitch;
      if (st.pmod) pitch += ((prevOut >> 5) * pitch) >> 10;
      pitch = clamp(pitch, 0, 0x3FFF);
      var f = st.counter >> 12;
      var frac = (st.counter >> 4) & 255;
      var h = st.hist;
      var g = frac * 4;
      s = h[0] * GAUSS[g] + h[1] * GAUSS[g + 1] + h[2] * GAUSS[g + 2] + h[3] * GAUSS[g + 3];
      st.counter += pitch;
      var adv = (st.counter >> 12) - f;
      while (adv-- > 0) {
        h[0] = h[1]; h[1] = h[2]; h[2] = h[3];
        h[3] = this.nextBrr(v, st);
      }
      st.counter &= 0xFFF;
      s = clamp(Math.round(s) * 2, -32768, 32767);
    }
    return (s * st.env) >> 11;
  };

  SnesBus.prototype.nextBrr = function (v, st) {
    var b = st.brr, src = st.inLoop ? b.loop : b.first;
    if (st.pos >= src.length) {
      if (b.loop) { st.inLoop = true; st.pos = 0; src = b.loop; }
      else { st.mode = RELEASE; st.env = 0; v.active = false; return 0; }
    }
    return src[st.pos++];
  };

  function snesStart(v) {
    var st = v.snes;
    if (!st) return;
    var inst = v.instrument || {};
    var plan = samplePlan(v, v.note);
    var sn = inst.snes || {};
    st.adsr = sn.adsr === false ? null : { ar: clamp(sn.ar === undefined ? 15 : sn.ar, 0, 15), dr: clamp(sn.dr === undefined ? 7 : sn.dr, 0, 7), sl: clamp(sn.sl === undefined ? 7 : sn.sl, 0, 7), sr: clamp(sn.sr || 0, 0, 31) };
    st.echo = !!sn.echo;
    st.noise = !!sn.noise;
    st.pmod = !!sn.pmod;
    st.mode = ATTACK;
    st.envCount = 0;
    st.env = st.adsr ? 0 : 0x7FF;
    st.counter = 0;
    st.pos = 0;
    st.inLoop = false;
    st.hist = [0, 0, 0, 0];
    st.plan = plan;
    st.brr = plan ? brrFor(plan.pcm) : null;
    snesPitch(v, 0);
    snesVolume(v);
  }

  function snesPitch(v, frac) {
    var st = v.snes;
    if (!st || !v.instrument) return;
    var plan = st.plan;
    var rate = plan ? plan.pcm.rate : SNES_RATE;
    var semis = plan && plan.fixed ? v.currentPitch(frac) - v.note : v.currentPitch(frac) - (plan ? plan.root : 60);
    st.pitch = clamp(Math.round(4096 * rate / SNES_RATE * Math.pow(2, semis / 12)), 0, 0x3FFF);
  }

  function snesVolume(v) {
    var st = v.snes;
    if (!st || !v.instrument) return;
    var vol = v.currentVolume();
    var base = Math.round(vol * 127);
    st.volL = Math.round(base * v.panL);
    st.volR = Math.round(base * v.panR);
    if (v.instrument && v.instrument.snes && v.instrument.snes.surround) st.volR = -st.volR;
  }

  S.registerBus("snes", SnesBus);
  S.registerKind("snes", {
    gain: 2.0,
    bus: "snes",
    noteOn: function (v, restart) {
      if (restart || !v.snes || !v.snes.brr) snesStart(v);
      else { snesPitch(v, 0); snesVolume(v); }
    },
    noteOff: function (v) {
      v.released = true;
      v.releaseTick = 0;
      if (v.snes) v.snes.mode = RELEASE;
      return true;
    },
    cut: function (v) { if (v.snes) { v.snes.env = 0; v.snes.mode = RELEASE; } },
    frame: function (v) {
      snesVolume(v);
      snesPitch(v, 0);
      if (v.snes && v.snes.mode === RELEASE && v.snes.env <= 0) v.active = false;
    },
    pan: function (v) { v.panL = S.panLeft(v.pan); v.panR = S.panRight(v.pan); snesVolume(v); }
  });


  var PCE_CLOCK = 3579545;
  var PCE_DEFAULT_WAVE = (function () {
    var w = [];
    for (var i = 0; i < 32; i++) w.push(Math.round(15.5 + 15.5 * Math.sin((i + 0.5) / 32 * Math.PI * 2)));
    return w;
  })();

  function pceAmp(vol31, bal15) {
    if (vol31 <= 0 || bal15 <= 0) return 0;
    var db = (31 - vol31) * 1.5 + (15 - bal15) * 3;
    return Math.pow(10, -db / 20);
  }

  S.registerKind("pce", {
    gain: 0.5,
    init: function (v) { v.lfsr = 1; v.ncount = 0; v.balL = 15; v.balR = 15; v.ddaPos = 0; },
    noteOn: function (v, restart) {
      if (!restart) return;
      v.phase = 0;
      v.ddaPos = 0;
      v.dda = v.instrument && v.instrument.type === "sample" ? samplePlan(v, v.note) : null;
    },
    sample: function (v, rate, frac) {
      var inst = v.instrument;
      var vol31 = Math.round(v.currentVolume() * 31);
      var amp = pceAmp(vol31, 15);
      if (amp <= 0) return 0;
      if (v.dda) {
        var d = v.dda, data = d.pcm.data, i = Math.floor(v.ddaPos);
        if (i >= data.length) {
          if (d.pcm.loopStart >= 0 && d.pcm.loopEnd > d.pcm.loopStart) { v.ddaPos = d.pcm.loopStart; i = d.pcm.loopStart; }
          else { v.active = false; return 0; }
        }
        var pitch = d.fixed ? 0 : v.currentPitch(frac) - d.root;
        v.ddaPos += d.pcm.rate * Math.pow(2, pitch / 12) / rate;
        var q = Math.round((clamp(data[i], -1, 1) + 1) * 15.5);
        return ((q - 15.5) / 15.5) * amp;
      }
      var noiseCh = (v.channel === "pce5" || v.channel === "pce6") && inst.noiseMode === 1;
      if (noiseCh) {
        var nf = S.noteFrequency(v.currentPitch(frac)) * 8;
        v.ncount += nf / rate;
        var steps = Math.min(64, Math.floor(v.ncount));
        v.ncount -= Math.floor(v.ncount);
        for (var k = 0; k < steps; k++) {
          var fb = ((v.lfsr >> 0) ^ (v.lfsr >> 1) ^ (v.lfsr >> 11) ^ (v.lfsr >> 12) ^ (v.lfsr >> 17)) & 1;
          v.lfsr = ((v.lfsr >> 1) | (fb << 17)) >>> 0;
        }
        return ((v.lfsr & 1) ? 1 : -1) * amp;
      }
      var f = S.noteFrequency(v.currentPitch(frac));
      var period = clamp(Math.round(PCE_CLOCK / (32 * f)), 1, 4095);
      var dt = PCE_CLOCK / (32 * period) / rate;
      v.phase += dt;
      if (v.phase >= 1) v.phase -= Math.floor(v.phase);
      var wave = inst.wave && inst.wave.values && inst.wave.values.length ? inst.wave.values : PCE_DEFAULT_WAVE;
      var n = wave.length;
      var max = inst.type === "wave" ? 31 : (inst.type === "n163" ? 15 : 31);
      var w = wave[Math.floor(v.phase * n) % n];
      return ((w / max) * 2 - 1) * amp;
    },
    frame: function (v) { if (v.envelopeDone()) v.active = false; },
    pan: function (v) {
      var bl = v.pan > 0 ? Math.round(15 - v.pan / 64 * 15) : 15;
      var br = v.pan < 0 ? Math.round(15 + v.pan / 64 * 15) : 15;
      v.panL = bl <= 0 ? 0 : Math.pow(10, -(15 - bl) * 3 / 20);
      v.panR = br <= 0 ? 0 : Math.pow(10, -(15 - br) * 3 / 20);
    }
  });


  var GB_DUTY = [0.125, 0.25, 0.5, 0.75];
  var GB_DEFAULT_WAVE = [0, 2, 4, 6, 8, 10, 12, 14, 15, 15, 15, 14, 14, 13, 13, 12, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 1, 0, 0, 0];

  function gbPan(v) {
    var p = v.pan;
    v.panL = p > 21 ? 0 : 1;
    v.panR = p < -21 ? 0 : 1;
  }

  S.registerKind("gbpulse", {
    gain: 0.42,
    sample: function (v, rate, frac) {
      var inst = v.instrument;
      var t = v.released ? v.releaseTick : v.tick;
      var vol = Math.round(v.currentVolume() * 15);
      if (vol <= 0) return 0;
      var f = S.noteFrequency(v.currentPitch(frac));
      var x = clamp(Math.round(2048 - 131072 / f), 0, 2047);
      var dt = 131072 / (2048 - x) / rate;
      if (dt >= 0.5) return 0;
      var duty = GB_DUTY[clamp(Math.round(v.dutyIndex(t, 2)), 0, 3)];
      return v.pulseSample(duty, dt) * (vol / 15);
    },
    frame: function (v) { if (v.envelopeDone()) v.active = false; },
    pan: gbPan
  });

  S.registerKind("gbwave", {
    gain: 0.5,
    sample: function (v, rate, frac) {
      var inst = v.instrument;
      var vol = v.currentVolume();
      var level = vol < 0.125 ? 0 : (vol < 0.354 ? 0.25 : (vol < 0.707 ? 0.5 : 1));
      if (!level) return 0;
      var f = S.noteFrequency(v.currentPitch(frac));
      var x = clamp(Math.round(2048 - 65536 / f), 0, 2047);
      var dt = 65536 / (2048 - x) / rate;
      v.phase += dt;
      if (v.phase >= 1) v.phase -= Math.floor(v.phase);
      var wave = GB_DEFAULT_WAVE, max = 15;
      if (inst.wave && inst.wave.values && inst.wave.values.length) {
        wave = inst.wave.values;
        max = inst.type === "wave" || inst.type === "fds" ? (inst.type === "fds" ? 63 : 31) : 15;
      }
      var w = wave[Math.floor(v.phase * wave.length) % wave.length];
      var q = Math.round(w / max * 15);
      return ((q / 15) * 2 - 1) * level;
    },
    frame: function (v) { if (v.envelopeDone()) v.active = false; },
    pan: gbPan
  });

  S.registerKind("gbnoise", {
    gain: 0.4,
    init: function (v) { v.lfsr = 0x7FFF; v.ncount = 0; },
    noteOn: function (v, restart) { if (restart) v.lfsr = 0x7FFF; },
    sample: function (v, rate, frac) {
      var inst = v.instrument;
      var vol = Math.round(v.currentVolume() * 15);
      if (vol <= 0) return 0;
      var t = v.released ? v.releaseTick : v.tick;
      var short = inst.noiseMode === 1;
      var dutyEnv = inst.duty && inst.duty.values.length ? S.envelopeValue(inst.duty, t, v.released, -1) : -1;
      if (v.dutyOverride >= 0) short = (v.dutyOverride & 1) === 1;
      else if (dutyEnv >= 0 && inst.noiseTracksNote) short = (dutyEnv & 1) === 1;
      var target = 262144 * Math.pow(2, (v.currentPitch(frac) - 96) / 8);
      var s = clamp(Math.round(Math.log(262144 / Math.max(1, target)) / Math.LN2), 0, 13);
      var clk = 262144 / Math.pow(2, s);
      v.ncount += clk / rate;
      var steps = Math.min(128, Math.floor(v.ncount));
      v.ncount -= Math.floor(v.ncount);
      for (var i = 0; i < steps; i++) {
        var fb = (v.lfsr ^ (v.lfsr >> 1)) & 1;
        v.lfsr = (v.lfsr >> 1) | (fb << 14);
        if (short) v.lfsr = (v.lfsr & ~0x40) | (fb << 6);
      }
      return ((v.lfsr & 1) ? -1 : 1) * (vol / 15);
    },
    frame: function (v) { if (v.envelopeDone()) v.active = false; },
    pan: gbPan
  });


  var PAULA_CLOCK = 3546895;

  function AmigaBus(outRate, opts) {
    NativeBus.call(this, outRate, outRate);
    var song = (opts && opts.song) || {};
    this.sep = clamp(song.amigaSeparation === undefined ? 70 : song.amigaSeparation, 0, 100) / 100;
    var f = song.amigaFilter || "a500";
    this.lp1L = f === "off" ? null : new OnePole(outRate, 4420, false);
    this.lp1R = f === "off" ? null : new OnePole(outRate, 4420, false);
    this.led = f === "led";
    if (this.led) { this.l2 = [new OnePole(outRate, 3275, false), new OnePole(outRate, 3275, false)]; this.r2 = [new OnePole(outRate, 3275, false), new OnePole(outRate, 3275, false)]; }
    this.dcL = new OnePole(outRate, 10, true);
    this.dcR = new OnePole(outRate, 10, true);
  }
  inherit(AmigaBus, NativeBus);

  AmigaBus.prototype.add = function (v, slot) {
    NativeBus.prototype.add.call(this, v, slot);
    var n = parseInt(String(v.channel).replace(/\D/g, ""), 10) || 1;
    v.amigaLeft = n === 1 || n === 4;
  };

  AmigaBus.prototype.next = function (frac) {
    var L = 0, R = 0, voices = this.voices, sep = this.sep;
    for (var i = 0; i < voices.length; i++) {
      var v = voices[i];
      var s = v.active ? amigaSample(v, this.outRate, frac) : 0;
      var gl = this.gainL(i), gr = this.gainR(i);
      if (!this.meter(i, s * gl)) continue;
      var near = 0.5 + sep / 2, far = 0.5 - sep / 2;
      var l = v.amigaLeft ? near : far, r = v.amigaLeft ? far : near;
      L += s * gl * l * 2 * v.panL;
      R += s * gr * r * 2 * v.panR;
    }
    if (this.lp1L) { L = this.lp1L.process(L); R = this.lp1R.process(R); }
    if (this.led) { L = this.l2[1].process(this.l2[0].process(L)); R = this.r2[1].process(this.r2[0].process(R)); }
    this.out[0] = this.dcL.process(L);
    this.out[1] = this.dcR.process(R);
    return this.out;
  };

  function amigaSample(v, rate, frac) {
    var d = v.paula;
    if (!d) return 0;
    var data = d.pcm.data, i = Math.floor(d.pos);
    var loop = d.pcm.loopStart >= 0 && d.pcm.loopEnd > d.pcm.loopStart;
    var end = loop ? Math.min(d.pcm.loopEnd, data.length) : data.length;
    if (i >= end) {
      if (loop) { d.pos = d.pcm.loopStart + ((d.pos - end) % (end - d.pcm.loopStart)); i = Math.floor(d.pos); }
      else { v.active = false; return 0; }
    }
    var semis = d.fixed ? v.currentPitch(frac) - v.note : v.currentPitch(frac) - d.root;
    var hz = d.pcm.rate * Math.pow(2, semis / 12);
    var k = 0;
    while (hz / (1 << k) > PAULA_CLOCK / 113 && k < 4) k++;
    var src = k ? halved(d.pcm, k) : data;
    var period = clamp(Math.round(PAULA_CLOCK / (hz / (1 << k))), 113, 65535);
    var step = PAULA_CLOCK / period / rate * (1 << k);
    d.pos += step;
    var q = Math.round(clamp(src[Math.min(src.length - 1, i >> k)], -1, 1) * 127);
    var vol = Math.round(v.currentVolume() * 64);
    return (q / 128) * (vol / 64);
  }

  function halved(pcm, k) {
    if (!pcm.octaves) pcm.octaves = [];
    if (pcm.octaves[k]) return pcm.octaves[k];
    var src = k === 1 ? pcm.data : halved(pcm, k - 1);
    var out = new Float32Array(Math.ceil(src.length / 2));
    for (var i = 0; i < out.length; i++) out[i] = ((src[2 * i] || 0) + (src[2 * i + 1] === undefined ? src[2 * i] || 0 : src[2 * i + 1])) / 2;
    return (pcm.octaves[k] = out);
  }

  S.registerBus("amiga", AmigaBus);
  S.registerKind("amiga", {
    gain: 0.55,
    bus: "amiga",
    noteOn: function (v, restart) {
      if (!restart && v.paula) return;
      var plan = samplePlan(v, v.note);
      v.paula = plan ? { pcm: plan.pcm, root: plan.root, fixed: plan.fixed, pos: 0 } : null;
    },
    frame: function (v) { if (v.envelopeDone()) v.active = false; },
    pan: function (v) { v.panL = S.panLeft(v.pan); v.panR = S.panRight(v.pan); }
  });


  function chans(prefix, n, labelFn, kind, extra) {
    var out = [];
    for (var i = 1; i <= n; i++) {
      var c = { id: prefix + i, label: labelFn(i), short: extra ? extra(i) : prefix.toUpperCase() + i, kind: typeof kind === "function" ? kind(i) : kind };
      out.push(c);
    }
    return out;
  }

  S.registerChip("epsm", {
    label: "EPSM (YM2608 FM on a Famicom)", short: "EPSM", bits: 16, stereo: true, group: "famicom",
    channels: chans("epsq", 3, function (i) { return "EPSM Square " + i; }, "s5b", function (i) { return "ES" + i; }).map(function (c) { c.gain = 0.494; return c; })
      .concat(chans("epfm", 6, function (i) { return "EPSM FM " + i; }, "opna", function (i) { return "EF" + i; }))
      .concat(chans("eprh", 6, function (i) { return "EPSM " + ["Kick", "Snare", "Cymbal", "Hi-hat", "Tom", "Rim"][i - 1]; }, "rhythm", function (i) { return ["BD", "SD", "TC", "HH", "TM", "RS"][i - 1]; }))
  });
  S.registerChip("ym2612", {
    label: "Sega Genesis FM (YM2612)", short: "OPN2", bits: 16, stereo: true, group: "sega",
    channels: chans("ym", 6, function (i) { return i === 6 ? "Genesis FM 6 / DAC" : "Genesis FM " + i; }, "opn", function (i) { return "G" + i; })
  });
  S.registerChip("sn76489", {
    label: "Sega PSG (SN76489)", short: "PSG", bits: 8, group: "sega",
    channels: chans("psg", 3, function (i) { return "PSG Square " + i; }, "sn", function (i) { return "P" + i; })
      .concat([{ id: "psgn", label: "PSG Noise", short: "PN", kind: "snnoise" }])
  });
  S.registerChip("snes", {
    label: "Super Nintendo (S-DSP)", short: "SNES", bits: 16, stereo: true, group: "nintendo",
    count: function (song) { return (song && song.snesChannels) || 8; },
    channels: chans("snes", 8, function (i) { return "SNES " + i; }, "snes", function (i) { return "S" + i; })
  });
  S.registerChip("pce", {
    label: "PC Engine (HuC6280)", short: "PCE", bits: 16, stereo: true, group: "other",
    channels: chans("pce", 6, function (i) { return "PCE " + i; }, "pce", function (i) { return "E" + i; })
  });
  S.registerChip("gb", {
    label: "Game Boy (DMG)", short: "GB", bits: 8, stereo: true, group: "nintendo",
    channels: [
      { id: "gbp1", label: "GB Pulse 1", short: "GP1", kind: "gbpulse" },
      { id: "gbp2", label: "GB Pulse 2", short: "GP2", kind: "gbpulse" },
      { id: "gbw", label: "GB Wave", short: "GW", kind: "gbwave" },
      { id: "gbn", label: "GB Noise", short: "GN", kind: "gbnoise" }
    ]
  });
  S.registerChip("amiga", {
    label: "Amiga (Paula)", short: "AMIGA", bits: 16, stereo: true, group: "other",
    channels: chans("ami", 4, function (i) { return "Amiga " + i; }, "amiga", function (i) { return "A" + i; })
  });

  S.INSTRUMENT_TYPES.push("opn", "sample", "wave");
  S.INSTRUMENT_TYPE_LABELS.opn = "FM";
  S.INSTRUMENT_TYPE_LABELS.sample = "Sample";
  S.INSTRUMENT_TYPE_LABELS.wave = "Wave";

  var WANTS = {
    "2a03": ["2a03", "dpcm"], mmc5: ["2a03"], vrc6: ["vrc6", "2a03"], vrc7: ["vrc7"], fds: ["fds", "2a03"],
    n163: ["n163", "2a03"], s5b: ["s5b", "2a03"],
    epsm: ["opn", "s5b", "2a03"], ym2612: ["opn", "sample"], sn76489: ["2a03"], snes: ["sample"],
    pce: ["wave", "2a03", "sample"], gb: ["2a03", "wave"], amiga: ["sample"]
  };

  function typeForChannel(ch) {
    var info = S.CHANNEL_INFO[ch];
    if (!info) return "2a03";
    if (info.kind === "dpcm") return "dpcm";
    switch (info.chip) {
      case "2a03": case "mmc5": case "sn76489": return "2a03";
      case "epsm": return info.kind === "s5b" ? "s5b" : (info.kind === "rhythm" ? "2a03" : "opn");
      case "ym2612": return "opn";
      case "snes": case "amiga": return "sample";
      case "pce": return "wave";
      case "gb": return info.kind === "gbwave" ? "wave" : "2a03";
    }
    return info.chip;
  }

  var basePresetForType = S.presetForType;
  S.presetForType = function (type, name) {
    switch (type) {
      case "opn": {
        var lib = root.ChipFM && root.ChipFM.find("Overdrive (Thunder Force IV)");
        var inst = S.makeInstrument(name || "fm guitar", { type: "opn", color: "#F97316", volume: [15] });
        inst.fm = lib ? makeFm(lib.fm) : makeFm(DEFAULT_FM);
        return inst;
      }
      case "sample": {
        var s = S.makeInstrument(name || "guitar", { type: "sample", color: "#E879F9", volume: [15] });
        s.sample = -1;
        s.lib = "guitar_power";
        s.root = 52;
        s.snes = { adsr: true, ar: 15, dr: 7, sl: 7, sr: 0, echo: false };
        return s;
      }
      case "wave": {
        var w = S.makeInstrument(name || "wave lead", { type: "wave", color: "#22D3EE", volume: [15, 15, 14, 13, 13, 12], volumeLoop: 5, vibratoDepth: 4, vibratoSpeed: 6 });
        w.wave = S.makeEnvelope(PCE_DEFAULT_WAVE.slice());
        return w;
      }
    }
    return basePresetForType(type, name);
  };

  var baseMakeInstrument = S.makeInstrument;
  S.makeInstrument = function (name, opts) {
    var inst = baseMakeInstrument(name, opts);
    opts = opts || {};
    if (inst.type === "opn") inst.fm = makeFm(opts.fm || DEFAULT_FM);
    if (inst.type === "sample") {
      inst.sample = opts.sample === undefined ? -1 : opts.sample;
      if (opts.lib) inst.lib = opts.lib;
      inst.root = opts.root === undefined ? 60 : opts.root;
      if (opts.map) inst.map = opts.map;
      inst.snes = opts.snes || { adsr: true, ar: 15, dr: 7, sl: 7, sr: 0, echo: false };
    }
    if (inst.type === "wave" && !inst.wave) inst.wave = S.makeEnvelope(PCE_DEFAULT_WAVE.slice());
    return inst;
  };

  var Chip16 = {
    makeFm: makeFm,
    makeOp: makeOp,
    fmFromRegs: fmFromRegs,
    fmToRegs: fmToRegs,
    FMChannel: FMChannel,
    FMOp: FMOp,
    OPNBus: OPNBus,
    volumeToTl: volumeToTl,
    CARRIERS: CARRIERS,
    LFO_HZ: LFO_HZ,
    DEFAULT_FM: DEFAULT_FM,
    YM_CLOCK: YM_CLOCK,
    EPSM_CLOCK: EPSM_CLOCK,
    makePcm: makePcm,
    libPcm: libPcm,
    resolvePcm: resolvePcm,
    samplePlan: samplePlan,
    b64ToBytes: b64ToBytes,
    bytesToB64: bytesToB64,
    brrEncode: brrEncode,
    brrDecodeBlock: brrDecodeBlock,
    brrFor: brrFor,
    adpcmRoundTrip: adpcmRoundTrip,
    rhythmSounds: rhythmSounds,
    RHYTHM_NAMES: RHYTHM_NAMES,
    PCE_DEFAULT_WAVE: PCE_DEFAULT_WAVE,
    GB_DEFAULT_WAVE: GB_DEFAULT_WAVE,
    WANTS: WANTS,
    typeForChannel: typeForChannel,
    NativeBus: NativeBus,
    OnePole: OnePole
  };

  root.Chip16 = Chip16;
  S.Chip16 = Chip16;
  if (typeof module === "object" && module.exports) module.exports = Chip16;
})(typeof window !== "undefined" ? window : globalThis);

