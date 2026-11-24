(function (root) {
  "use strict";

  var S = root.ChipSynth;
  var VERSION = 228;

  function C16() { return root.Chip16; }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

  var CHIPS = {
    base: { id: 0x06, name: "NES", chans: ["pulse1", "pulse2", "triangle", "noise", "dpcm"] },
    vrc6: { id: 0x88, name: "VRC6", chans: ["vrc6p1", "vrc6p2", "vrc6saw"] },
    vrc7: { id: 0x9d, name: "VRC7", chans: ["fm1", "fm2", "fm3", "fm4", "fm5", "fm6"] },
    fds: { id: 0x8a, name: "FDS", chans: ["fds"] },
    mmc5: { id: 0x8b, name: "MMC5", chans: ["mmc5p1", "mmc5p2", null] },
    n163: { id: 0x8c, name: "Namco 163", chans: ["n163w1", "n163w2", "n163w3", "n163w4", "n163w5", "n163w6", "n163w7", "n163w8"] },
    s5b: { id: 0x80, name: "Sunsoft 5B", chans: ["s5b1", "s5b2", "s5b3"] },
    epsm: { id: 0x8e, name: "YM2608", chans: ["epfm1", "epfm2", "epfm3", "epfm4", "epfm5", "epfm6", "epsq1", "epsq2", "epsq3", "eprh1", "eprh2", "eprh3", "eprh4", "eprh5", "eprh6", null] },
    ym2612: { id: 0x83, name: "YM2612", chans: ["ym1", "ym2", "ym3", "ym4", "ym5", "ym6"] },
    sn76489: { id: 0x03, name: "SN76489", chans: ["psg1", "psg2", "psg3", "psgn"] },
    snes: { id: 0x87, name: "SNES", chans: ["snes1", "snes2", "snes3", "snes4", "snes5", "snes6", "snes7", "snes8"] },
    pce: { id: 0x05, name: "PC Engine", chans: ["pce1", "pce2", "pce3", "pce4", "pce5", "pce6"] },
    gb: { id: 0x04, name: "Game Boy", chans: ["gbp1", "gbp2", "gbw", "gbn"] },
    amiga: { id: 0x81, name: "Amiga", chans: ["ami1", "ami2", "ami3", "ami4"] }
  };
  var BY_ID = {};
  Object.keys(CHIPS).forEach(function (k) { BY_ID[CHIPS[k].id] = k; });

  var COMPOUND = { 0x02: [0x83, 0x03], 0x42: [0xa0, 0x03], 0x43: [0x03, 0x89], 0x46: [0x06, 0x9d] };

  var RELATIVES = {
    0xa0: { key: "ym2612", map: ["ym1", "ym2", "ym3", null, null, null, "ym4", "ym5", "ym6"] },
    0xbd: { key: "ym2612", map: ["ym1", "ym2", "ym3", null, null, null, "ym4", "ym5", "ym6", null, null] },
    0xbe: { key: "ym2612", map: ["ym1", "ym2", "ym3", "ym4", "ym5", "ym6", null] },
    0xb7: { key: "epsm", map: ["epfm1", "epfm2", "epfm3", null, null, null, "epfm4", "epfm5", "epfm6", "epsq1", "epsq2", "epsq3", "eprh1", "eprh2", "eprh3", "eprh4", "eprh5", "eprh6", null] },
    0x89: { key: "vrc7", map: ["fm1", "fm2", "fm3", "fm4", "fm5", "fm6", null, null, null], note: "a YM2413 (OPLL) was read as the VRC7, whose built-in patches differ" }
  };

  var OTHER_CHANNELS = {
    0x07: 3, 0x47: 3, 0x08: 13, 0x09: 13, 0x49: 16, 0x82: 8, 0x84: 2, 0x85: 4, 0x86: 1, 0x8d: 6, 0x8f: 9,
    0x90: 9, 0x91: 18, 0x92: 4, 0x93: 1, 0x94: 4, 0x95: 8, 0x96: 4, 0x97: 6, 0x98: 8, 0x99: 1, 0x9a: 3,
    0x9b: 16, 0x9c: 6, 0x9e: 16, 0x9f: 1, 0xa1: 5, 0xa2: 11, 0xa3: 11, 0xa4: 20, 0xa5: 14, 0xa6: 17,
    0xa7: 11, 0xa8: 4, 0xa9: 4, 0xaa: 4, 0xab: 1, 0xac: 5, 0xad: 5, 0xae: 42, 0xaf: 44, 0xb0: 16,
    0xb1: 32, 0xb2: 10, 0xb3: 12, 0xb4: 5, 0xb5: 8, 0xb6: 9, 0xb8: 8, 0xb9: 16, 0xba: 5, 0xbb: 4,
    0xbc: 4, 0xbf: 3, 0xc0: 1, 0xc1: 4, 0xc2: 8, 0xc3: 16, 0xc4: 16, 0xc5: 4, 0xc6: 4, 0xc7: 6,
    0xc8: 1, 0xc9: 4, 0xca: 1, 0xcb: 32, 0xcc: 6, 0xcd: 4, 0xce: 2, 0xcf: 3, 0xd0: 3, 0xd1: 3,
    0xd2: 32, 0xd3: 6, 0xd4: 4, 0xd5: 8, 0xd6: 8, 0xde: 19, 0xe0: 19, 0xe1: 1, 0xe2: 1, 0xe3: 1,
    0xf0: 2, 0xf1: 2, 0xfc: 1, 0xfd: 1
  };

  function chipFlags(key, song) {
    switch (key) {
      case "base": case "vrc6": case "fds": case "mmc5": case "vrc7": return "clockSel=0";
      case "n163": return "clockSel=0\nchannels=" + (clamp(song.n163Channels || 4, 1, 8) - 1);
      case "s5b": return "clockSel=6\nchipType=2";
      case "epsm": return "clockSel=0\nprescale=0";
      case "ym2612": return "clockSel=0\nladderEffect=" + (song.genesisChip === "ym3438" ? "false" : "true");
      case "sn76489": return "clockSel=0\nchipType=0";
      case "gb": return "chipType=0";
      case "pce": return "clockSel=0\nchipType=0";
      case "amiga": return "clockSel=0\nchipType=" + (song.amigaFilter === "a1200" ? 1 : 0) + "\nstereoSep=" + Math.round(clamp(song.amigaSeparation === undefined ? 70 : song.amigaSeparation, 0, 100) * 127 / 100);
    }
    return "";
  }


  function furVolMax(kind) {
    switch (kind) {
      case "opn": case "opna": case "snes": return 127;
      case "amiga": return 64;
      case "pce": case "rhythm": return 31;
      case "saw": return 42;
      case "fds": return 32;
      default: return 15;
    }
  }
  function isFm(kind) { return kind === "opn" || kind === "opna"; }
  function toFurVol(kind, v) {
    v = clamp(v, 0, 15);
    if (isFm(kind)) return 127 - C16().volumeToTl(v);
    return Math.round(v / 15 * furVolMax(kind));
  }
  function fromFurVol(kind, fv) {
    if (isFm(kind)) {
      var best = 15, err = 1e9;
      for (var v = 0; v <= 15; v++) { var e = Math.abs(toFurVol(kind, v) - fv); if (e < err) { err = e; best = v; } }
      return best;
    }
    return clamp(Math.round(fv / furVolMax(kind) * 15), 0, 15);
  }

  function toFurNote(m) { return clamp(m + 48, 0, 179); }
  function fromFurNote(v) { return v - 48; }

  var FUR_TO_DT = [7, 6, 5, 0, 1, 2, 3, 4];
  var DT_TO_FUR = [3, 4, 5, 6, 7, 2, 1, 0];

  function vibToFur(speed, depth) {
    var x = speed > 0 ? clamp(Math.round(speed * 3.84), 1, 15) : 0;
    var y = depth > 0 ? clamp(Math.round(depth * 15 / 24), 1, 15) : 0;
    return (x << 4) | y;
  }
  function vibFromFur(v) {
    var x = (v >> 4) & 15, y = v & 15;
    return { speed: x ? clamp(Math.round(x / 3.84), 1, 12) : 0, depth: y ? clamp(Math.round(y * 24 / 15), 1, 15) : 0 };
  }

  function panToFur(pan) {
    var l = pan <= 0 ? 15 : Math.round(15 * (64 - pan) / 64);
    var r = pan >= 0 ? 15 : Math.round(15 * (64 + pan) / 64);
    return (l << 4) | r;
  }
  function panFromFur(v) {
    var l = (v >> 4) & 15, r = v & 15;
    if (l === r) return 0;
    return l > r ? -Math.round((1 - r / l) * 64) : Math.round((1 - l / r) * 64);
  }

  function furType(inst, kind) {
    var t = inst ? inst.type : "2a03";
    switch (kind) {
      case "pulse": case "triangle": case "noise": case "dpcm": return 34;
      case "vrc6pulse": return 12;
      case "saw": return 26;
      case "fm": return 13;
      case "fds": return 15;
      case "n163": return 17;
      case "s5b": return 6;
      case "opn": case "opna": return t === "sample" ? 4 : 1;
      case "rhythm": return 1;
      case "sn": case "snnoise": return 0;
      case "gbpulse": case "gbnoise": case "gbwave": return 2;
      case "pce": return 5;
      case "snes": return 29;
      case "amiga": return 4;
    }
    return 34;
  }
  function naturalType(inst) {
    switch (inst.type) {
      case "opn": return 1;
      case "vrc7": return 13;
      case "vrc6": return 12;
      case "fds": return 15;
      case "n163": return 17;
      case "s5b": return 6;
      case "sample": return 4;
      case "wave": return 5;
    }
    return 34;
  }
  var TYPE_SUFFIX = { 0: "PSG", 1: "FM", 2: "GB", 4: "sample", 5: "PCE", 6: "AY", 12: "VRC6", 13: "VRC7", 15: "FDS", 17: "N163", 26: "saw", 29: "SNES", 34: "NES" };
  var TYPE_KIND = { 0: "sn", 1: "opn", 2: "gbpulse", 4: "amiga", 5: "pce", 6: "s5b", 12: "vrc6pulse", 13: "fm", 15: "fds", 17: "n163", 26: "saw", 29: "snes", 33: "opn", 34: "pulse" };


  function Writer() { this.buf = new Uint8Array(1 << 16); this.n = 0; }
  Writer.prototype.grow = function (k) {
    if (this.n + k <= this.buf.length) return;
    var nb = new Uint8Array(Math.max(this.buf.length * 2, this.n + k + 1024));
    nb.set(this.buf.subarray(0, this.n));
    this.buf = nb;
  };
  Writer.prototype.u8 = function (v) { this.grow(1); this.buf[this.n++] = v & 255; };
  Writer.prototype.i8 = function (v) { this.u8(v < 0 ? v + 256 : v); };
  Writer.prototype.u16 = function (v) { this.u8(v); this.u8(v >> 8); };
  Writer.prototype.u32 = function (v) { this.u16(v & 0xffff); this.u16((v >>> 16) & 0xffff); };
  Writer.prototype.i32 = function (v) { this.u32(v >>> 0); };
  Writer.prototype.f32 = function (v) {
    var b = new DataView(new ArrayBuffer(4));
    b.setFloat32(0, v, true);
    for (var i = 0; i < 4; i++) this.u8(b.getUint8(i));
  };
  Writer.prototype.str = function (s) {
    var bytes = utf8(String(s || ""));
    for (var i = 0; i < bytes.length; i++) this.u8(bytes[i]);
    this.u8(0);
  };
  Writer.prototype.id = function (s) { for (var i = 0; i < 4; i++) this.u8(s.charCodeAt(i)); };
  Writer.prototype.bytes = function (a) { this.grow(a.length); this.buf.set(a, this.n); this.n += a.length; };
  Writer.prototype.set32 = function (at, v) { for (var i = 0; i < 4; i++) this.buf[at + i] = (v >>> (8 * i)) & 255; };
  Writer.prototype.set16 = function (at, v) { this.buf[at] = v & 255; this.buf[at + 1] = (v >> 8) & 255; };
  Writer.prototype.result = function () { return this.buf.slice(0, this.n); };
  Writer.prototype.block = function (id, fn) {
    this.id(id);
    var at = this.n;
    this.u32(0);
    fn(this);
    this.set32(at, this.n - at - 4);
  };

  function utf8(s) {
    if (typeof TextEncoder !== "undefined") return new TextEncoder().encode(s);
    return Buffer.from(s, "utf8");
  }
  function fromUtf8(bytes) {
    if (typeof TextDecoder !== "undefined") return new TextDecoder().decode(bytes);
    return Buffer.from(bytes).toString("utf8");
  }

  function Reader(bytes) {
    this.b = bytes;
    this.p = 0;
    this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  }
  Reader.prototype.need = function (n) { if (this.p < 0 || this.p + n > this.b.length) throw new Error("the file ends too early"); };
  Reader.prototype.u8 = function () { this.need(1); return this.b[this.p++]; };
  Reader.prototype.i8 = function () { var v = this.u8(); return v > 127 ? v - 256 : v; };
  Reader.prototype.u16 = function () { this.need(2); var v = this.view.getUint16(this.p, true); this.p += 2; return v; };
  Reader.prototype.i16 = function () { this.need(2); var v = this.view.getInt16(this.p, true); this.p += 2; return v; };
  Reader.prototype.u32 = function () { this.need(4); var v = this.view.getUint32(this.p, true); this.p += 4; return v; };
  Reader.prototype.i32 = function () { this.need(4); var v = this.view.getInt32(this.p, true); this.p += 4; return v; };
  Reader.prototype.f32 = function () { this.need(4); var v = this.view.getFloat32(this.p, true); this.p += 4; return v; };
  Reader.prototype.id = function () { this.need(4); var s = String.fromCharCode(this.b[this.p], this.b[this.p + 1], this.b[this.p + 2], this.b[this.p + 3]); this.p += 4; return s; };
  Reader.prototype.str = function () {
    var start = this.p;
    while (this.p < this.b.length && this.b[this.p] !== 0) this.p++;
    var s = fromUtf8(this.b.subarray(start, this.p));
    this.p++;
    return s;
  };
  Reader.prototype.skip = function (n) { this.p += n; };


  function songToFur(src, opts) {
    opts = opts || {};
    var song = S.normalizeSong(JSON.parse(JSON.stringify(src)));
    var warnings = [];
    var warned = {};
    function warn(key, text) { if (!warned[key]) { warned[key] = true; warnings.push(text); } }
    var fpr = song.framesPerRow || 6;
    var rows = clamp(song.patternRows, 1, 256);
    if (song.patternRows > 256) warn("rows", "Furnace patterns hold 256 rows; the rest were left out");
    var orderLen = Math.min(256, song.order.length);
    if (song.order.length > 256) warn("order", "Furnace songs hold 256 order rows; the rest were left out");

    var chipKeys = [];
    if (song.base !== false) chipKeys.push("base");
    S.EXPANSION_ORDER.forEach(function (x) { if (song.expansions.indexOf(x) >= 0 && CHIPS[x]) chipKeys.push(x); });
    var ourChans = S.channelsFor(song);
    var furChans = [];
    chipKeys.forEach(function (k) {
      CHIPS[k].chans.forEach(function (c) { furChans.push(c && ourChans.indexOf(c) >= 0 ? c : null); });
    });
    var nCh = furChans.length;

    var furIns = [], insKey = {};
    function note(i, kind) {
      var inst = song.instruments[i];
      if (!inst) return;
      var t = furType(inst, kind);
      if (insKey[i + ":" + t] === undefined) { insKey[i + ":" + t] = -1; furIns.push({ src: i, type: t, kind: kind }); }
    }
    ourChans.forEach(function (ch) {
      var kind = S.channelKind(ch);
      (song.patterns[ch] || []).forEach(function (p) {
        p.forEach(function (c) { if (c && S.isNote(c) && c.instrument !== undefined && c.instrument !== null) note(c.instrument, kind); });
      });
    });
    song.instruments.forEach(function (inst, i) {
      if (furIns.some(function (f) { return f.src === i; })) return;
      var t = naturalType(inst);
      insKey[i + ":" + t] = -1;
      furIns.push({ src: i, type: t, kind: TYPE_KIND[t] });
    });
    furIns.sort(function (a, b) { return a.src - b.src || a.type - b.type; });
    if (furIns.length > 256) { warn("ins", "Furnace songs hold 256 instruments; the rest were left out"); furIns.length = 256; }
    furIns.forEach(function (f, k) { insKey[f.src + ":" + f.type] = k; });
    function insIndex(i, kind) {
      var inst = song.instruments[i];
      if (!inst) return 0;
      var k = insKey[i + ":" + furType(inst, kind)];
      return k === undefined || k < 0 ? 0 : k;
    }

    var samples = [], sampleIndex = {};
    function addPcm(entry) {
      if (!entry) return -1;
      var key = entry.lib ? "lib:" + entry.lib : "pcm:" + (entry.name || "") + ":" + (entry.data || "").length + ":" + (entry.data || "").slice(0, 32) + ":" + entry.root;
      if (sampleIndex[key] !== undefined) return sampleIndex[key];
      var r = C16().resolvePcm(entry);
      if (!r) return -1;
      var rootNote = entry.lib ? r.root : (entry.root === undefined ? r.root : entry.root);
      samples.push({ kind: "pcm", name: entry.name || entry.lib || "sample", rate: r.rate, root: rootNote, data: r.data, loopStart: r.loopStart, loopEnd: r.loopEnd });
      return (sampleIndex[key] = samples.length - 1);
    }
    function addDpcm(idx, loop) {
      var s = song.samples && song.samples[idx];
      if (!s) return -1;
      var key = "dpcm:" + idx;
      if (sampleIndex[key] !== undefined) {
        if (loop) samples[sampleIndex[key]].loop = true;
        return sampleIndex[key];
      }
      samples.push({ kind: "dpcm", name: s.name || "dpcm", bytes: S.hexToBytes(s.data), loop: !!loop });
      return (sampleIndex[key] = samples.length - 1);
    }
    function pcmRoot(entry) {
      if (!entry) return 60;
      if (entry.lib) { var r = C16().resolvePcm(entry); return r ? r.root : 60; }
      return entry.root === undefined ? 60 : entry.root;
    }

    var waves = [];
    function addWave(inst, height, srcMax) {
      var vals = inst.wave.values;
      waves.push({ name: inst.name, width: vals.length, height: height, data: vals.map(function (v) { return clamp(Math.round(v / srcMax * height), 0, height); }) });
      return waves.length - 1;
    }

    var n163Free = Math.max(16, (128 - 8 * clamp(song.n163Channels || 4, 1, 8)) * 2), n163Pos = 0;

    var insBlocks = furIns.map(function (f) {
      var inst = song.instruments[f.src], t = f.type, kind = f.kind;
      var w = new Writer();
      w.u16(VERSION);
      w.u16(t);
      var multi = furIns.filter(function (g) { return g.src === f.src; }).length > 1;
      feature(w, "NA", function (b) { b.str((inst.name || ("instrument " + f.src)) + (multi ? " (" + TYPE_SUFFIX[t] + ")" : "")); });

      if (t === 1) {
        var fm = inst.fm || C16().makeFm(C16().DEFAULT_FM);
        feature(w, "FM", function (b) {
          b.u8(0xf4);
          b.u8(((fm.alg & 7) << 4) | (fm.fb & 7));
          b.u8(((fm.ams & 3) << 3) | (fm.fms & 7));
          b.u8(0);
          b.u8(0);
          [0, 2, 1, 3].forEach(function (k) {
            var o = fm.ops[k];
            b.u8((DT_TO_FUR[o.dt & 7] << 4) | (o.mul & 15));
            b.u8(o.tl & 127);
            b.u8(((o.ks & 3) << 6) | (o.ar & 31));
            b.u8(((o.am ? 1 : 0) << 7) | (o.d1r & 31));
            b.u8((2 << 5) | (o.d2r & 31));
            b.u8(((o.sl & 15) << 4) | (o.rr & 15));
            b.u8(o.ssg & 15);
            b.u8(0);
          });
        });
      }
      if (t === 13) {
        var patch = inst.type === "vrc7" ? (inst.fmPatch || 0) : 1;
        var regs = patch === 0 ? (inst.fmRegs || S.VRC7_PATCHES[0].regs) : (S.VRC7_PATCHES[patch] || S.VRC7_PATCHES[1]).regs;
        feature(w, "FM", function (b) {
          b.u8(0x32);
          b.u8(regs[3] & 7);
          b.u8((((regs[3] >> 3) & 1) << 3) | ((regs[3] >> 4) & 1));
          b.u8(patch & 31);
          b.u8(0);
          [0, 1].forEach(function (k) {
            var r0 = regs[k];
            var tl = k === 0 ? regs[2] & 63 : 0;
            var ksl = k === 0 ? (regs[2] >> 6) & 3 : (regs[3] >> 6) & 3;
            var arDr = regs[4 + k], slRr = regs[6 + k];
            b.u8((((r0 >> 4) & 1) << 7) | (r0 & 15));
            b.u8(tl);
            b.u8((((r0 >> 6) & 1) << 5) | (arDr >> 4));
            b.u8((((r0 >> 7) & 1) << 7) | (ksl << 5) | (arDr & 15));
            b.u8(2 << 5);
            b.u8(slRr & 255);
            b.u8(((r0 >> 5) & 1) << 3);
            b.u8(0);
          });
        });
      }

      var waveIndex = -1;
      if (inst.wave && inst.wave.values && inst.wave.values.length && (t === 5 || t === 15 || t === 17 || (t === 2 && kind === "gbwave"))) {
        var srcMax = inst.type === "fds" ? 63 : (inst.type === "wave" ? 31 : 15);
        waveIndex = addWave(inst, t === 5 ? 31 : (t === 15 ? 63 : 15), srcMax);
      }
      feature(w, "MA", function (b) {
        b.u16(8);
        macro(b, 0, inst.volume, function (v) { return toFurVol(kind, v); }, false);
        macro(b, 1, inst.arpeggio, function (v) { return v; }, true);
        if (kind === "pulse" || kind === "vrc6pulse" || kind === "gbpulse") {
          macro(b, 2, inst.duty, function (v) { return clamp(v, 0, kind === "vrc6pulse" ? 7 : 3); }, false);
        } else if ((kind === "noise" || kind === "gbnoise") && inst.noiseMode === 1) {
          macro(b, 2, { values: [1], loop: -1, release: -1 }, function (v) { return v; }, false);
        } else if (t === 6) {
          if (inst.noiseFreq && inst.noiseFreq.values && inst.noiseFreq.values.length) macro(b, 2, inst.noiseFreq, function (v) { return clamp(v, 0, 31); }, false);
          else if (inst.s5bNoise) macro(b, 2, { values: [inst.s5bNoisePeriod || 8], loop: -1, release: -1 }, function (v) { return clamp(v, 0, 31); }, false);
        }
        if (t === 6) {
          if (inst.mixer && inst.mixer.values && inst.mixer.values.length) macro(b, 3, inst.mixer, function (v) { return (~v) & 3; }, false);
          else if (inst.s5bNoise) macro(b, 3, { values: [3], loop: -1, release: -1 }, function (v) { return v; }, false);
        }
        if (waveIndex >= 0) macro(b, 3, { values: [waveIndex], loop: -1, release: -1 }, function (v) { return v; }, false);
        if (t === 1 && inst.fm && (inst.fm.lr & 3) !== 3) macro(b, 12, { values: [inst.fm.lr & 3], loop: -1, release: -1 }, function (v) { return v; }, false);
        b.u8(255);
      });
      if (inst.pitch && inst.pitch.values && inst.pitch.values.some(function (v) { return v !== 0; })) {
        warn("pitch", "pitch envelopes were not written: Furnace's pitch macro counts in other units");
      }

      if (inst.type === "sample" && (t === 4 || t === 29 || t === 5)) {
        var list = song.pcm || [];
        var mainEntry = inst.sample >= 0 && list[inst.sample] ? list[inst.sample] : (inst.lib ? C16().libPcm(inst.lib) : null);
        var main = addPcm(mainEntry);
        var instRoot = inst.root !== undefined ? inst.root : pcmRoot(mainEntry);
        var needMap = !!inst.map || (mainEntry && Math.abs(instRoot - pcmRoot(mainEntry)) > 0.01);
        var mapEntries = [];
        if (needMap) {
          for (var n = 0; n < 120; n++) {
            var midi = n + 12, m = inst.map && inst.map[midi], entry = null, ntp = midi;
            if (m) {
              entry = m.sample >= 0 ? list[m.sample] : (m.lib ? C16().libPcm(m.lib) : null);
              ntp = midi - (m.root !== undefined ? m.root : midi) + pcmRoot(entry);
            } else if (mainEntry) {
              entry = mainEntry;
              ntp = midi - instRoot + pcmRoot(mainEntry);
            }
            mapEntries.push([clamp(Math.round(ntp) - 12, 0, 119), entry ? addPcm(entry) : -1]);
          }
        }
        feature(w, "SM", function (b) {
          b.u16(Math.max(0, main));
          b.u8(needMap ? 3 : 2);
          b.u8(32);
          mapEntries.forEach(function (e) { b.u16(e[0]); b.u16(e[1] < 0 ? 0xffff : e[1]); });
        });
      }
      if (inst.type === "dpcm" && t === 34) {
        var keys = inst.samples || {}, first = -1, entries = [];
        for (var n2 = 0; n2 < 120; n2++) {
          var d = keys[n2 + 12];
          var si = d && d.sample >= 0 ? addDpcm(d.sample, d.loop) : -1;
          if (si >= 0 && first < 0) first = si;
          var init = d && song.samples && song.samples[d.sample] ? song.samples[d.sample].initial : 64;
          entries.push({ idx: si, pitch: d ? clamp(d.pitch === undefined ? 15 : d.pitch, 0, 15) : 255, delta: d ? clamp(init === undefined ? 64 : init, 0, 127) : 255 });
        }
        feature(w, "SM", function (b) {
          b.u16(Math.max(0, first));
          b.u8(3);
          b.u8(32);
          entries.forEach(function (e, k) { b.u16(k); b.u16(e.idx < 0 ? 0xffff : e.idx); });
        });
        feature(w, "NE", function (b) {
          b.u8(1);
          entries.forEach(function (e) { b.u8(e.pitch); b.u8(e.delta); });
        });
      }
      if (t === 29) {
        var sn = inst.snes || {};
        feature(w, "SN", function (b) {
          b.u8((clamp(sn.dr === undefined ? 7 : sn.dr, 0, 7) << 4) | clamp(sn.ar === undefined ? 15 : sn.ar, 0, 15));
          b.u8((clamp(sn.sl === undefined ? 7 : sn.sl, 0, 7) << 5) | clamp(sn.sr || 0, 0, 31));
          b.u8(sn.adsr === false ? 0 : 0x10);
          b.u8(127);
          b.u8(0);
        });
      }
      if (t === 17) {
        var size = clamp(inst.n163WaveSize || (inst.wave ? inst.wave.values.length : 16), 4, 248);
        if (n163Pos + size > n163Free) { warn("n163", "the Namco 163 waves do not all fit in its RAM; some share a place"); n163Pos = 0; }
        var pos = n163Pos;
        n163Pos += size;
        feature(w, "N1", function (b) { b.i32(Math.max(0, waveIndex)); b.u8(pos); b.u8(size); b.u8(3); b.u8(0); });
      }
      if (t === 15) {
        feature(w, "FD", function (b) {
          b.i32(inst.fdsModSpeed || 0);
          b.i32(inst.fdsModDepth || 0);
          b.u8(0);
          for (var k = 0; k < 32; k++) b.i8(clamp(inst.mod && inst.mod.values[k] !== undefined ? inst.mod.values[k] : 0, -4, 3));
        });
      }
      if (t === 2) {
        feature(w, "GB", function (b) { b.u8(0x0f); b.u8(64); b.u8(1); b.u8(0); });
      }
      feature(w, "EN", function () { });
      return w.result();
    });

    var loopPoint = clamp(song.loopPoint || 0, 0, orderLen - 1);
    var endFx = song.loop === false ? [0xff, 0] : (loopPoint > 0 ? [0x0b, loopPoint] : null);
    var tailCi = -1;
    if (endFx) for (var t0 = 0; t0 < nCh; t0++) if (furChans[t0]) { tailCi = t0; break; }
    var snesCi = -1;
    var quiet = 1e9;
    for (var cs = 0; cs < nCh; cs++) {
      if (!furChans[cs] || S.channelKind(furChans[cs]) !== "snes") continue;
      var p0 = (song.patterns[furChans[cs]] || [])[song.order[0][furChans[cs]] || 0] || [];
      var busy = 0;
      for (var r0 = 0; r0 < Math.min(8, rows); r0++) if (p0[r0]) busy++;
      if (busy < quiet) { quiet = busy; snesCi = cs; }
    }
    var echo = song.snesEcho || {};

    var fxCols = [], patBlocks = [], furOrder = [];
    furChans.forEach(function (ch, ci) {
      var col = [];
      fxCols[ci] = 1;
      if (!ch) { for (var o = 0; o < orderLen; o++) col.push(0); furOrder.push(col); return; }
      var kind = S.channelKind(ch);
      var pats = song.patterns[ch] || [];
      var used = {};
      for (var o2 = 0; o2 < orderLen; o2++) { var pi = song.order[o2][ch] || 0; used[pi] = true; col.push(pi); }
      var extra = {}, next = pats.length;
      if (ci === snesCi && echo.on && next <= 255) {
        var efx = [[0x18, 1], [0x19, clamp(echo.delay === undefined ? 5 : echo.delay, 0, 15)], [0x1a, (echo.volL === undefined ? 40 : echo.volL) & 255], [0x1b, (echo.volR === undefined ? 40 : echo.volR) & 255], [0x1c, (echo.feedback === undefined ? 70 : echo.feedback) & 255]];
        (echo.fir && echo.fir.length === 8 ? echo.fir : [127, 0, 0, 0, 0, 0, 0, 0]).forEach(function (c, k) { efx.push([0x30 + k, c & 255]); });
        extra[next] = { src: col[0], at: [], spread: efx };
        col[0] = next++;
        used[col[0]] = true;
      }
      if (ci === tailCi) {
        if (next > 255) warn("tail", "the loop point was not written: this channel has too many patterns");
        else {
          var last = orderLen - 1;
          if (extra[col[last]]) extra[col[last]].at.push([rows - 1, [endFx]]);
          else { extra[next] = { src: col[last], at: [[rows - 1, [endFx]]], spread: [] }; col[last] = next++; used[col[last]] = true; }
        }
      }
      furOrder.push(col);
      Object.keys(used).map(Number).sort(function (a, b) { return a - b; }).forEach(function (pi) {
        var ex = extra[pi];
        var pat = (ex ? pats[ex.src] : pats[pi]) || S.emptyPattern(rows);
        var built = writePattern(pat, ch, kind, ci, pi, ex);
        if (built.cols > fxCols[ci]) fxCols[ci] = built.cols;
        patBlocks.push(built.bytes);
      });
    });

    function writePattern(pat, ch, kind, ci, pi, ex) {
      var w = new Writer();
      w.u8(0);
      w.u8(ci);
      w.u16(pi);
      w.str("");
      var vmax = furVolMax(kind);
      var st = { vol: null, arp: false, legato: false, volSlide: false, pitchSlide: false, echo: null, lfo: null };
      var skip = 0, maxCols = 1, spread = ex ? ex.spread.slice() : [];
      function flush() {
        while (skip > 0) {
          if (skip === 1) { w.u8(0); skip = 0; } else { var k = Math.min(skip, 129); w.u8(0x80 | (k - 2)); skip -= k; }
        }
      }
      for (var r = 0; r < rows; r++) {
        var c = pat[r] || null;
        var fx = [];
        var noteVal = null, insVal = null, volVal = null;
        if (c) {
          var nt = c.note, isN = S.isNote(c);
          if (nt === S.NOTE_OFF) noteVal = 181;
          else if (nt === S.NOTE_CUT) noteVal = 180;
          else if (isN) noteVal = toFurNote(nt);
          if (st.volSlide) { fx.push([0x0a, 0]); st.volSlide = false; }
          if (st.pitchSlide) { fx.push([0x01, 0]); st.pitchSlide = false; }
          if (isN) {
            var inst = song.instruments[c.instrument] || song.instruments[0];
            insVal = insIndex(c.instrument, kind);
            var hasVol = c.volume !== undefined && c.volume !== null;
            var want = hasVol ? toFurVol(kind, c.volume) : (c.legato ? null : vmax);
            if (want !== null && (hasVol || want !== st.vol)) { volVal = want; st.vol = want; }
            if (c.arp !== undefined && c.arp !== null && song.arpeggios && song.arpeggios[c.arp]) {
              var vals = song.arpeggios[c.arp].env.values.filter(function (v) { return v > 0; });
              if (vals.length > 2) warn("arp", "arpeggios of more than three notes keep their first three in Furnace");
              fx.push([0x00, (clamp(vals[0] || 0, 0, 15) << 4) | clamp(vals[1] || 0, 0, 15)]);
              st.arp = true;
            } else if (st.arp) { fx.push([0x00, 0]); st.arp = false; }
            if (c.legato && !st.legato) { fx.push([0xea, 1]); st.legato = true; }
            else if (!c.legato && st.legato) { fx.push([0xea, 0]); st.legato = false; }
            if (kind === "snes" && inst && inst.snes) {
              var e = inst.snes.echo ? 1 : 0;
              if (e !== st.echo) { fx.push([0x12, e]); st.echo = e; }
            }
            if (isFm(kind) && inst && inst.type === "opn" && inst.fm) {
              var lfo = (inst.fm.lfo || 0) & 15;
              if (lfo !== st.lfo) { fx.push([0x10, (((lfo >> 3) & 1) << 4) | (lfo & 7)]); st.lfo = lfo; }
            }
            if (c.slide !== undefined && c.slide !== null) {
              var span = rowsToNext(pat, r) * fpr, semis = c.slide - nt, a = Math.abs(semis);
              if (a > 0 && a <= 15) fx.push([semis > 0 ? 0xe1 : 0xe2, (clamp(Math.round(a * 8 / span), 1, 15) << 4) | a]);
              else if (a > 15) { fx.push([semis > 0 ? 0x01 : 0x02, clamp(Math.round(a * 32 / span), 1, 255)]); st.pitchSlide = true; }
            }
          } else if (c.volume !== undefined && c.volume !== null) {
            volVal = toFurVol(kind, c.volume);
            st.vol = volVal;
          }
          if (c.volSlide !== undefined && c.volSlide !== null) {
            var span2 = rowsToNext(pat, r) * fpr;
            var from = volVal !== null ? volVal : (st.vol === null ? vmax : st.vol);
            var to = toFurVol(kind, c.volSlide), dv = to - from, ad = Math.abs(dv);
            if (ad > 0) {
              var fine = Math.round(ad * 64 / span2);
              if (fine <= 255) fx.push([dv > 0 ? 0xf3 : 0xf4, clamp(fine, 1, 255)]);
              else { var sp = clamp(Math.round(ad / span2), 1, 15); fx.push([0x0a, dv > 0 ? sp << 4 : sp]); }
              st.volSlide = true;
              st.vol = to;
            }
          }
          if ((c.vibSpeed !== undefined && c.vibSpeed !== null) || (c.vibDepth !== undefined && c.vibDepth !== null)) fx.push([0x04, vibToFur(c.vibSpeed || 0, c.vibDepth || 0)]);
          if (c.pan !== undefined && c.pan !== null) fx.push([0x08, panToFur(c.pan)]);
          if (c.fine !== undefined && c.fine !== null) fx.push([0xe5, clamp(0x80 + Math.round(c.fine * 2), 0, 255)]);
          if (c.duty !== undefined && c.duty !== null && c.duty >= 0 && (kind === "pulse" || kind === "vrc6pulse" || kind === "gbpulse")) fx.push([0x12, c.duty]);
          if (kind === "fds") {
            if (c.modDepth !== undefined && c.modDepth !== null) fx.push([0x11, clamp(c.modDepth, 0, 63)]);
            if (c.modSpeed !== undefined && c.modSpeed !== null) { var ms = clamp(c.modSpeed, 0, 4095); fx.push([0x12, 0x10 | ((ms >> 8) & 15)]); fx.push([0x13, ms & 255]); }
          }
          if (c.speed) { fx.push([0x09, clamp(c.speed, 1, 255)]); fx.push([0x0f, clamp(c.speed, 1, 255)]); }
          if (c.cut) fx.push([0xec, clamp(c.cut, 1, 255)]);
          if (c.delay) fx.push([0xed, clamp(c.delay, 1, 255)]);
        }
        if (ex) ex.at.forEach(function (a) { if (a[0] === r) fx = a[1].concat(fx); });
        while (spread.length && fx.length < 8) fx.push(spread.shift());
        if (fx.length > 8) { warn("fx", "a row had more than eight effects; the extra ones were left out"); fx = fx.slice(0, 8); }
        if (noteVal === null && insVal === null && volVal === null && !fx.length) { skip++; continue; }
        flush();
        var mask = (noteVal !== null ? 1 : 0) | (insVal !== null ? 2 : 0) | (volVal !== null ? 4 : 0);
        var m2 = 0, m3 = 0;
        fx.forEach(function (e2, k) { if (k < 4) m2 |= 3 << (k * 2); else m3 |= 3 << ((k - 4) * 2); });
        if (m2) mask |= 0x20;
        if (m3) mask |= 0x40;
        w.u8(mask);
        if (m2) w.u8(m2);
        if (m3) w.u8(m3);
        if (noteVal !== null) w.u8(noteVal);
        if (insVal !== null) w.u8(insVal);
        if (volVal !== null) w.u8(volVal);
        fx.forEach(function (e3) { w.u8(e3[0]); w.u8(e3[1]); });
        if (fx.length > maxCols) maxCols = fx.length;
      }
      w.u8(0xff);
      return { bytes: w.result(), cols: maxCols };
    }

    var out = new Writer();
    var magic = "-Furnace module-";
    for (var i = 0; i < 16; i++) out.u8(magic.charCodeAt(i));
    out.u16(VERSION);
    out.u16(0);
    out.u32(32);
    for (i = 0; i < 8; i++) out.u8(0);

    var at = {};
    var groove = song.groove && song.groove.length ? song.groove.slice(0, 16).map(function (x) { return clamp(x | 0, 1, 255); }) : [clamp(fpr, 1, 255)];
    out.block("INFO", function (w) {
      w.u8(0);
      w.u8(groove[0]);
      w.u8(groove[1] || groove[0]);
      w.u8(1);
      w.f32(60);
      w.u16(rows);
      w.u16(orderLen);
      w.u8(song.rowsPerBeat || 4);
      w.u8((song.rowsPerBeat || 4) * (song.beatsPerBar || 4));
      w.u16(furIns.length);
      w.u16(waves.length);
      w.u16(samples.length);
      w.u32(patBlocks.length);
      for (i = 0; i < 32; i++) w.u8(i < chipKeys.length ? CHIPS[chipKeys[i]].id : 0);
      for (i = 0; i < 32; i++) w.u8(64);
      for (i = 0; i < 32; i++) w.u8(0);
      at.flags = w.n;
      for (i = 0; i < 32; i++) w.u32(0);
      w.str(song.name || "song");
      w.str(opts.author || "");
      w.f32(440);
      [0, 2, 2, 1, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1].forEach(function (v) { w.u8(v); });
      at.ins = w.n; for (i = 0; i < furIns.length; i++) w.u32(0);
      at.wave = w.n; for (i = 0; i < waves.length; i++) w.u32(0);
      at.smp = w.n; for (i = 0; i < samples.length; i++) w.u32(0);
      at.pat = w.n; for (i = 0; i < patBlocks.length; i++) w.u32(0);
      for (var c = 0; c < nCh; c++) for (var o = 0; o < orderLen; o++) w.u8(clamp(furOrder[c][o], 0, 255));
      for (c = 0; c < nCh; c++) w.u8(clamp(fxCols[c], 1, 8));
      for (c = 0; c < nCh; c++) w.u8(0);
      for (c = 0; c < nCh; c++) w.u8(0);
      for (c = 0; c < nCh; c++) w.str("");
      for (c = 0; c < nCh; c++) w.str("");
      w.str("Made in the microStudio Chip Studio");
      w.f32(1);
      [0, 0, 0, 0, 0, 1, 1, 0, 0, 1, 0, 0, 1, 4, 0, 0, 1, 1, 0, 0, 0, 0, 2, 0, 1, 0, 0, 0].forEach(function (v) { w.u8(v); });
      w.u16(150); w.u16(150);
      w.str(""); w.str("");
      w.u8(0); w.u8(0); w.u8(0); w.u8(0);
      w.str(chipKeys.map(function (k) { return CHIPS[k].name; }).join(" + "));
      for (i = 0; i < 5; i++) w.str("");
      for (i = 0; i < chipKeys.length; i++) { w.f32(1); w.f32(0); w.f32(0); }
      w.u32(0);
      w.u8(1);
      for (i = 0; i < 8; i++) w.u8(0);
      w.u8(groove.length);
      for (i = 0; i < 16; i++) w.u8(groove[i] || 0);
      w.u8(0);
      w.u32(0); w.u32(0); w.u32(0);
    });

    chipKeys.forEach(function (k, n) {
      var text = chipFlags(k, song);
      if (!text) return;
      out.set32(at.flags + n * 4, out.n);
      out.block("FLAG", function (w) { w.str(text); });
    });
    insBlocks.forEach(function (b, k) { out.set32(at.ins + k * 4, out.n); out.id("INS2"); out.u32(b.length); out.bytes(b); });
    waves.forEach(function (wv, k) {
      out.set32(at.wave + k * 4, out.n);
      out.block("WAVE", function (w) { w.str(wv.name || ""); w.u32(wv.width); w.u32(0); w.u32(wv.height); wv.data.forEach(function (v) { w.i32(v); }); });
    });
    samples.forEach(function (sm, k) {
      out.set32(at.smp + k * 4, out.n);
      out.block("SMP2", function (w) {
        w.str(sm.name);
        if (sm.kind === "dpcm") {
          var rate = Math.round(S.CPU_CLOCK / S.DMC_PERIODS[15]);
          w.u32(sm.bytes.length * 8);
          w.u32(rate);
          w.u32(rate);
          w.u8(1);
          w.u8(0); w.u8(0); w.u8(0);
          w.i32(sm.loop ? 0 : -1);
          w.i32(sm.loop ? sm.bytes.length * 8 : -1);
          for (var z = 0; z < 16; z++) w.u8(0xff);
          w.bytes(sm.bytes);
          return;
        }
        var loop = sm.loopStart >= 0 && sm.loopEnd > sm.loopStart;
        w.u32(sm.data.length);
        w.u32(Math.round(sm.rate));
        w.u32(Math.round(sm.rate * Math.pow(2, (60 - sm.root) / 12)));
        w.u8(16);
        w.u8(0); w.u8(0); w.u8(0);
        w.i32(loop ? sm.loopStart : -1);
        w.i32(loop ? sm.loopEnd : -1);
        for (var z2 = 0; z2 < 16; z2++) w.u8(0xff);
        for (var q = 0; q < sm.data.length; q++) { var v = Math.round(clamp(sm.data[q], -1, 1) * 32767); w.u16(v < 0 ? v + 65536 : v); }
      });
    });
    patBlocks.forEach(function (b, k) { out.set32(at.pat + k * 4, out.n); out.id("PATN"); out.u32(b.length); out.bytes(b); });
    var bytes = out.result();
    bytes.warnings = warnings;
    return bytes;
  }

  function rowsToNext(pat, r, total) {
    var n = total || pat.length;
    for (var k = r + 1; k < n; k++) if (pat[k]) return k - r;
    return Math.max(1, n - r);
  }

  function feature(w, code, fn) {
    w.u8(code.charCodeAt(0));
    w.u8(code.charCodeAt(1));
    var at = w.n;
    w.u16(0);
    fn(w);
    w.set16(at, w.n - at - 2);
  }

  function macro(b, code, env, map, signed) {
    var vals = env && env.values ? env.values : [];
    if (!vals.length) return;
    var n = Math.min(255, vals.length);
    b.u8(code);
    b.u8(n);
    b.u8(env.loop >= 0 && env.loop < n ? env.loop : 255);
    b.u8(env.release >= 0 && env.release < n ? env.release : 255);
    b.u8(0);
    b.u8(((signed ? 1 : 0) << 6) | 1);
    b.u8(0);
    b.u8(1);
    for (var i = 0; i < n; i++) {
      var v = map(vals[i]);
      if (signed) b.i8(clamp(v, -128, 127)); else b.u8(clamp(v, 0, 255));
    }
  }


  function isZlib(bytes) {
    return bytes.length > 2 && bytes[0] === 0x78 && ((bytes[0] << 8) | bytes[1]) % 31 === 0;
  }

  function inflate(bytes, done) {
    if (!isZlib(bytes)) { done(bytes); return; }
    if (typeof process !== "undefined" && process.versions && process.versions.node) {
      try { done(new Uint8Array(require("zlib").inflateSync(Buffer.from(bytes)))); } catch (e) { done(null, e); }
      return;
    }
    if (typeof DecompressionStream !== "undefined" && typeof Blob !== "undefined" && typeof Response !== "undefined") {
      var stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate"));
      new Response(stream).arrayBuffer().then(function (ab) { done(new Uint8Array(ab)); }, function (e) { done(null, e); });
      return;
    }
    done(null, "this browser cannot decompress files");
  }

  function readFur(input, done) {
    var bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
    inflate(bytes, function (data, err) {
      if (!data) { done(null, "the file could not be decompressed (" + (err && err.message || err) + ")"); return; }
      var song;
      try { song = parseFur(data); } catch (e) { done(null, e.message); return; }
      done(song);
    });
  }

  function parseFlags(text) {
    var out = {};
    String(text || "").split("\n").forEach(function (line) {
      var k = line.indexOf("=");
      if (k > 0) out[line.slice(0, k).trim()] = line.slice(k + 1).trim();
    });
    return out;
  }

  function parseFur(data) {
    var r = new Reader(data);
    if (data.length < 32 || fromUtf8(data.subarray(0, 16)) !== "-Furnace module-") throw new Error("this is not a Furnace module");
    r.p = 16;
    var version = r.u16();
    r.u16();
    var infoPtr = r.u32();
    var warnings = [];
    var mod = { version: version, chips: [], ins: [], waves: [], samples: [], patterns: {}, warnings: warnings, flags: [] };
    var insPtrs = [], wavePtrs = [], smpPtrs = [], patPtrs = [], flagPtrs = [];
    r.p = infoPtr;
    var blockId = r.id();
    r.u32();
    var i, c, o;
    if (blockId === "INFO") {
      r.u8();
      var sp1 = r.u8(), sp2 = r.u8();
      mod.arpSpeed = r.u8();
      mod.hz = r.f32();
      mod.rows = r.u16();
      mod.ordLen = r.u16();
      mod.hlA = r.u8();
      mod.hlB = r.u8();
      var insCount = r.u16(), waveCount = r.u16(), smpCount = r.u16();
      var patCount = r.u32();
      var ids = [];
      for (i = 0; i < 32; i++) ids.push(r.u8());
      r.skip(64);
      if (version >= 119) { for (i = 0; i < 32; i++) flagPtrs.push(r.u32()); } else r.skip(128);
      mod.name = r.str();
      mod.author = r.str();
      r.f32();
      r.skip(20);
      for (i = 0; i < insCount; i++) insPtrs.push(r.u32());
      for (i = 0; i < waveCount; i++) wavePtrs.push(r.u32());
      for (i = 0; i < smpCount; i++) smpPtrs.push(r.u32());
      for (i = 0; i < patCount; i++) patPtrs.push(r.u32());
      var chipFlagPtr = [], chipCount = 0;
      for (i = 0; i < 32 && ids[i]; i++) {
        chipCount++;
        (COMPOUND[ids[i]] || [ids[i]]).forEach(function (x, k) { mod.chips.push({ id: x, channels: channelCount(x) }); chipFlagPtr.push(k === 0 ? (flagPtrs[i] || 0) : 0); });
      }
      var nCh = mod.chips.reduce(function (a, ch) { return a + ch.channels; }, 0);
      mod.order = [];
      for (c = 0; c < nCh; c++) { var col = []; for (o = 0; o < mod.ordLen; o++) col.push(r.u8()); mod.order.push(col); }
      mod.fxCols = [];
      for (c = 0; c < nCh; c++) mod.fxCols.push(r.u8());
      mod.speeds = [sp1, sp2];
      try {
        r.skip(nCh * 2);
        for (c = 0; c < nCh; c++) r.str();
        for (c = 0; c < nCh; c++) r.str();
        r.str();
        if (version >= 59) r.f32();
        if (version >= 70) r.skip(28);
        if (version >= 96) r.skip(4);
        if (version >= 95) { r.str(); r.str(); var more = r.u8(); r.skip(3); r.skip(more * 4); }
        if (version >= 103) for (i = 0; i < 6; i++) r.str();
        if (version >= 135) { r.skip(12 * chipCount); var conns = r.u32(); r.skip(conns * 4); }
        if (version >= 136) r.u8();
        if (version >= 138) {
          r.u8();
          [155, 168, 183, 184, 188, 191, 200].forEach(function (v) { if (version >= v) r.u8(); });
        }
        if (version >= 139) {
          var spLen = r.u8(), sp = [];
          for (i = 0; i < 16; i++) sp.push(r.u8());
          if (spLen >= 1 && spLen <= 16) mod.speeds = sp.slice(0, spLen);
        }
      } catch (e) { mod.speeds = [sp1, sp2]; }
      chipFlagPtr.forEach(function (p, k) { mod.flags[k] = p ? readFlag(r, p) : {}; });
    } else if (blockId === "INF2") {
      mod.name = r.str();
      mod.author = r.str();
      for (i = 0; i < 6; i++) r.str();
      r.f32();
      r.u8();
      r.f32();
      r.u16();
      var nChips = r.u16();
      for (i = 0; i < nChips; i++) { var id2 = r.u16(), cc = r.u16(); r.skip(12); mod.chips.push({ id: id2, channels: cc }); }
      var nConn = r.u32();
      r.skip(nConn * 4);
      r.u8();
      var subPtrs = [];
      for (;;) {
        var type = r.u8();
        if (!type) break;
        var n = r.u32(), list = [];
        for (i = 0; i < n; i++) list.push(r.u32());
        if (type === 1) subPtrs = list;
        else if (type === 2) flagPtrs = list;
        else if (type === 4) insPtrs = list;
        else if (type === 5) wavePtrs = list;
        else if (type === 6) smpPtrs = list;
        else if (type === 7) patPtrs = list;
      }
      if (!subPtrs.length) throw new Error("the module has no song in it");
      var nCh2 = mod.chips.reduce(function (a, ch) { return a + ch.channels; }, 0);
      r.p = subPtrs[0];
      if (r.id() !== "SNG2") throw new Error("the song's data is damaged");
      r.u32();
      mod.hz = r.f32();
      mod.arpSpeed = r.u8();
      r.u8();
      mod.rows = r.u16();
      mod.ordLen = r.u16();
      mod.hlA = r.u8();
      mod.hlB = r.u8();
      r.u16(); r.u16();
      var spl = r.u8(), sps = [];
      for (i = 0; i < 16; i++) sps.push(r.u16());
      mod.speeds = sps.slice(0, clamp(spl, 1, 16));
      r.str(); r.str();
      mod.order = [];
      for (c = 0; c < nCh2; c++) { var col2 = []; for (o = 0; o < mod.ordLen; o++) col2.push(r.u8()); mod.order.push(col2); }
      mod.fxCols = [];
      for (c = 0; c < nCh2; c++) mod.fxCols.push(r.u8());
      mod.chips.forEach(function (ch, k) { mod.flags[k] = flagPtrs[k] ? readFlag(r, flagPtrs[k]) : {}; });
    } else {
      throw new Error("unknown song info block " + blockId);
    }

    insPtrs.forEach(function (p) { r.p = p; mod.ins.push(readInstrument(r, warnings)); });
    wavePtrs.forEach(function (p) {
      r.p = p;
      r.id(); r.u32();
      var name = r.str(), w = r.u32();
      r.u32();
      var h = r.u32(), vals = [];
      for (var k = 0; k < w; k++) vals.push(r.i32());
      mod.waves.push({ name: name, width: w, height: h, data: vals });
    });
    smpPtrs.forEach(function (p) { r.p = p; mod.samples.push(readSample(r, version, warnings)); });
    patPtrs.forEach(function (p) {
      r.p = p;
      var id3 = r.id();
      r.u32();
      if (id3 === "PATN") readPatn(r, mod, version);
      else if (id3 === "PATR") readPatr(r, mod, version);
    });
    return furModuleToSong(mod);
  }

  function readFlag(r, p) {
    var save = r.p, out = {};
    r.p = p;
    try { if (r.id() === "FLAG") { r.u32(); out = parseFlags(r.str()); } } catch (e) { out = {}; }
    r.p = save;
    return out;
  }

  function channelCount(id) {
    if (RELATIVES[id]) return RELATIVES[id].map.length;
    var k = BY_ID[id];
    if (k) return CHIPS[k].chans.length;
    return OTHER_CHANNELS[id] || 4;
  }

  function readPatn(r, mod, version) {
    var sub = r.u8();
    var ch = version >= 240 ? r.u16() : r.u8();
    var idx = r.u16();
    r.str();
    if (sub !== 0) return;
    var rows = [], row = 0;
    while (row < mod.rows) {
      var b = r.u8();
      if (b === 0xff) break;
      if (b & 0x80) { row += (b & 0x7f) + 2; continue; }
      if (!b) { row++; continue; }
      var m2 = (b & 0x20) ? r.u8() : 0, m3 = (b & 0x40) ? r.u8() : 0;
      var cell = { fx: [] };
      if (b & 1) { cell.note = r.u8(); if (cell.note === 183) { r.i32(); delete cell.note; } }
      if (b & 2) cell.ins = r.u8();
      if (b & 4) cell.vol = r.u8();
      for (var e = 0; e < 8; e++) {
        var bits = e < 4 ? (m2 >> (e * 2)) & 3 : (m3 >> ((e - 4) * 2)) & 3;
        if (e === 0) bits |= ((b >> 3) & 1) | (((b >> 4) & 1) << 1);
        var code = (bits & 1) ? r.u8() : -1, val = (bits & 2) ? r.u8() : -1;
        if (code >= 0) cell.fx.push([code, val]);
      }
      rows[row] = cell;
      row++;
    }
    (mod.patterns[ch] = mod.patterns[ch] || {})[idx] = rows;
  }

  function readPatr(r, mod, version) {
    var ch = r.u16(), idx = r.u16(), sub = r.u16();
    r.u16();
    var cols = mod.fxCols[ch] || 1, rows = [];
    for (var q = 0; q < mod.rows; q++) {
      var note = r.i16(), oct = r.i16(), ins = r.i16(), vol = r.i16(), fx = [];
      for (var k = 0; k < cols; k++) { var fc = r.i16(), fv = r.i16(); if (fc >= 0) fx.push([fc, fv]); }
      oct &= 255;
      if (oct > 127) oct -= 256;
      var cell = { fx: fx };
      if (note === 100) cell.note = 180;
      else if (note === 101) cell.note = 181;
      else if (note === 102) cell.note = 182;
      else if (note > 0 && note <= 12) {
        var semis = note === 12 ? 0 : note, oo = note === 12 ? oct + 1 : oct;
        cell.note = clamp(12 * (oo + 1) + semis + 48, 0, 179);
      }
      if (ins >= 0) cell.ins = ins;
      if (vol >= 0) cell.vol = vol;
      if (cell.note !== undefined || cell.ins !== undefined || cell.vol !== undefined || fx.length) rows[q] = cell;
    }
    if (version >= 51) r.str();
    if (sub === 0) (mod.patterns[ch] = mod.patterns[ch] || {})[idx] = rows;
  }

  function readInstrument(r, warnings) {
    var id = r.id();
    var size = r.u32();
    var end = r.p + size;
    var ins = { name: "", type: 0, macros: {}, fm: null, sample: null, useSample: false, map: null, version: 0, ne: null, snes: null, n1Wave: -1, wsWave: -1, fds: null };
    if (id !== "INS2") {
      warnings.push("an instrument in Furnace's old format was left empty");
      r.p = end;
      return ins;
    }
    ins.version = r.u16();
    ins.type = r.u16();
    while (r.p + 4 <= end) {
      var code = String.fromCharCode(r.u8(), r.u8());
      var len = r.u16();
      var fend = r.p + len;
      if (code === "EN") break;
      if (code === "NA") ins.name = r.str();
      else if (code === "FM") {
        var flags = r.u8(), opCount = flags & 15;
        var b1 = r.u8(), b2 = r.u8(), b3 = r.u8();
        if (ins.version >= 224) r.u8();
        var fm = { alg: (b1 >> 4) & 7, fb: b1 & 7, ams: (b2 >> 3) & 3, fms: b2 & 7, patch: b3 & 31, ops: [] };
        for (var k = 0; k < opCount && r.p + 8 <= fend; k++) {
          var o0 = r.u8(), o1 = r.u8(), o2 = r.u8(), o3 = r.u8(), o4 = r.u8(), o5 = r.u8(), o6 = r.u8(), o7 = r.u8();
          fm.ops.push({ ksr: o0 >> 7, dt: (o0 >> 4) & 7, mul: o0 & 15, sus: o1 >> 7, tl: o1 & 127, ks: o2 >> 6, vib: (o2 >> 5) & 1, ar: o2 & 31, am: o3 >> 7, ksl: (o3 >> 5) & 3, d1r: o3 & 31, egt: o4 >> 7, d2r: o4 & 31, sl: o5 >> 4, rr: o5 & 15, ssg: o6 & 15, ws: o7 & 7 });
        }
        ins.fm = fm;
      } else if (code === "MA") {
        var hlen = r.u16();
        while (r.p < fend) {
          var mstart = r.p;
          var mc = r.u8();
          if (mc === 255) break;
          var mlen = r.u8(), loop = r.u8(), rel = r.u8(), mode = r.u8(), ow = r.u8(), delay = r.u8(), speed = r.u8();
          r.p = mstart + hlen;
          var ws = (ow >> 6) & 3, mtype = (ow >> 1) & 3, vals = [];
          for (var q = 0; q < mlen; q++) vals.push(ws === 0 ? r.u8() : ws === 1 ? r.i8() : ws === 2 ? r.i16() : r.i32());
          if (mtype !== 0) { warnings.push("an ADSR or LFO macro in " + (ins.name || "an instrument") + " was left out"); continue; }
          ins.macros[mc] = stretchMacro(vals, loop === 255 ? -1 : loop, rel === 255 ? -1 : rel, Math.max(1, speed), delay, mode);
        }
      } else if (code === "SM") {
        ins.sample = r.u16();
        var sf = r.u8();
        r.u8();
        ins.useSample = !!(sf & 3);
        if (sf & 1) {
          ins.map = [];
          var entries = ins.version >= 246 ? 180 : 120;
          for (var z = 0; z < entries && r.p + 4 <= fend; z++) { var ntp = r.u16(), si = r.u16(); ins.map.push([ntp, si]); }
        }
      } else if (code === "NE") {
        if (r.u8()) {
          ins.ne = [];
          var ents = ins.version >= 246 ? 180 : 120;
          for (var z2 = 0; z2 < ents && r.p + 2 <= fend; z2++) ins.ne.push([r.u8(), r.u8()]);
        }
      } else if (code === "SN") {
        var ad = r.u8(), srr = r.u8(), fl = r.u8();
        ins.snes = { ar: ad & 15, dr: (ad >> 4) & 7, sl: (srr >> 5) & 7, sr: srr & 31, adsr: !!(fl & 16) };
      } else if (code === "N1") {
        ins.n1Wave = r.i32();
        r.u8();
        ins.n1Len = r.u8();
      } else if (code === "WS") {
        var first = r.i32();
        r.i32(); r.u8(); r.u8();
        if (r.u8()) ins.wsWave = first;
      } else if (code === "FD") {
        var spd = r.i32(), dep = r.i32();
        r.u8();
        var tab = [];
        for (var t2 = 0; t2 < 32 && r.p < fend; t2++) tab.push(r.i8());
        ins.fds = { speed: spd, depth: dep, table: tab };
      }
      r.p = fend;
    }
    r.p = end;
    return ins;
  }

  function stretchMacro(vals, loop, rel, speed, delay, mode) {
    var out = [], i;
    var first = vals.length ? vals[0] : 0;
    for (i = 0; i < delay; i++) out.push(first);
    var base = out.length;
    vals.forEach(function (v) { for (var k = 0; k < speed; k++) out.push(v); });
    return {
      values: out.slice(0, 255),
      loop: loop >= 0 ? Math.min(254, base + loop * speed) : -1,
      release: rel >= 0 ? Math.min(254, base + rel * speed) : -1,
      mode: mode
    };
  }

  function readSample(r, version, warnings) {
    var id = r.id();
    r.u32();
    var s = { name: "", data: null, dpcm: null, rate: 32000, c4: 32000, loopStart: -1, loopEnd: -1 };
    if (id === "SMP2") {
      s.name = r.str();
      var len = r.u32();
      s.rate = r.u32();
      s.c4 = r.u32();
      var depth = r.u8();
      r.u8(); r.u8(); r.u8();
      s.loopStart = r.i32();
      s.loopEnd = r.i32();
      r.skip(16);
      decodeDepth(r, s, depth, len, warnings);
    } else if (id === "SMPL") {
      s.name = r.str();
      var len2 = r.u32();
      s.rate = r.u32();
      r.u16(); r.u16();
      var d2 = r.u8();
      r.u8();
      s.c4 = version >= 32 ? r.u16() : s.rate;
      if (!s.c4) s.c4 = s.rate;
      s.loopStart = version >= 19 ? r.i32() : -1;
      s.loopEnd = s.loopStart >= 0 ? len2 : -1;
      decodeDepth(r, s, version < 58 ? 16 : d2, len2, warnings);
    }
    return s;
  }

  function decodeDepth(r, s, depth, len, warnings) {
    var out, i;
    if (depth === 16) { out = new Float32Array(len); for (i = 0; i < len; i++) out[i] = r.i16() / 32768; }
    else if (depth === 8) { out = new Float32Array(len); for (i = 0; i < len; i++) out[i] = r.i8() / 128; }
    else if (depth === 1) { var nb = Math.ceil(len / 8); s.dpcm = r.b.slice(r.p, r.p + nb); r.skip(nb); return; }
    else if (depth === 9) {
      var blocks = Math.ceil(len / 16), bytes = r.b.subarray(r.p, r.p + blocks * 9);
      r.skip(blocks * 9);
      var pcm = new Int16Array(blocks * 16), h = [0, 0];
      for (var b = 0; b < blocks && (b + 1) * 9 <= bytes.length; b++) h = C16().brrDecodeBlock(bytes.subarray(b * 9, b * 9 + 9), h[0], h[1], pcm, b * 16);
      out = new Float32Array(len);
      for (i = 0; i < len; i++) out[i] = pcm[i] / 16384;
    } else {
      warnings.push("the sample " + (s.name || "") + " is in a format (depth " + depth + ") the Chip Studio does not read");
      out = new Float32Array(1);
    }
    s.data = out;
  }

  function makeInstrument(fi, idx, kinds, song, mod, warnings) {
    var t = fi.type, inst, mc = fi.macros;
    var kind = kinds[0] || TYPE_KIND[t] || "pulse";
    var name = fi.name || ("instrument " + idx);
    function waveOf() {
      var wi = mc[3] && mc[3].values.length ? mc[3].values[0] : (fi.n1Wave >= 0 ? fi.n1Wave : (fi.wsWave >= 0 ? fi.wsWave : 0));
      return mod.waves[wi] || mod.waves[0] || null;
    }
    function dpcmFor(smp, pitch) {
      if (song._dpcmOf[smp] !== undefined) return song._dpcmOf[smp];
      var p = song._pcmOf[smp];
      if (p === undefined) return undefined;
      var src = mod.samples[smp];
      song.samples.push(S.makeSample(src.name || "sample", S.encodeSample(src.data, src.rate, pitch), 64));
      return (song._dpcmOf[smp] = song.samples.length - 1);
    }
    if ((t === 1 || t === 33) && fi.fm && fi.fm.ops.length === 4) {
      inst = S.makeInstrument(name, { type: "opn", color: "#F97316" });
      var fm = C16().makeFm({ alg: fi.fm.alg, fb: fi.fm.fb, ams: fi.fm.ams, fms: fi.fm.fms });
      [0, 2, 1, 3].forEach(function (ours, k) {
        var o = fi.fm.ops[k];
        fm.ops[ours] = C16().makeOp({ ar: o.ar, d1r: o.d1r, d2r: o.d2r, rr: o.rr, sl: o.sl, tl: o.tl, ks: o.ks, mul: o.mul, dt: FUR_TO_DT[o.dt & 7], am: o.am, ssg: o.ssg });
      });
      if (mc[12] && mc[12].values.length && mc[12].values[0] & 3) fm.lr = mc[12].values[0] & 3;
      inst.fm = fm;
    } else if (t === 13 && fi.fm) {
      inst = S.makeInstrument(name, { type: "vrc7", color: "#F472B6" });
      if (fi.fm.patch > 0 && fi.fm.patch <= 15) inst.fmPatch = fi.fm.patch;
      else {
        var m = fi.fm.ops[0] || {}, c = fi.fm.ops[1] || {};
        var dm = (fi.fm.ams & 1) || (m.ws & 1), dc = (fi.fm.fms & 1) || (c.ws & 1);
        var egtM = (m.ssg & 8) || m.egt ? 1 : 0, egtC = (c.ssg & 8) || c.egt ? 1 : 0;
        inst.fmPatch = 0;
        inst.fmRegs = [
          (m.am << 7) | (m.vib << 6) | (egtM << 5) | (m.ksr << 4) | (m.mul & 15),
          (c.am << 7) | (c.vib << 6) | (egtC << 5) | (c.ksr << 4) | (c.mul & 15),
          (m.ksl << 6) | (m.tl & 63),
          (c.ksl << 6) | (dc << 4) | (dm << 3) | (fi.fm.fb & 7),
          ((m.ar & 15) << 4) | (m.d1r & 15), ((c.ar & 15) << 4) | (c.d1r & 15),
          ((m.sl & 15) << 4) | (m.rr & 15), ((c.sl & 15) << 4) | (c.rr & 15)
        ];
      }
    } else if (t === 34 && fi.useSample && kinds.indexOf("dpcm") >= 0) {
      inst = S.makeInstrument(name, { type: "dpcm", color: "#A78BFA" });
      inst.samples = {};
      var keys = fi.map ? fi.map.length : 120, shift = keys === 180 ? -48 : 12;
      for (var n = 0; n < keys; n++) {
        var smp = fi.map ? fi.map[n][1] : fi.sample;
        if (smp === 0xffff || smp === null || smp >= mod.samples.length) continue;
        var ne = fi.ne && fi.ne[n];
        var pitch = ne && ne[0] <= 15 ? ne[0] : 15;
        var ours = dpcmFor(smp, pitch);
        if (ours === undefined) continue;
        var midi = n + shift;
        if (midi < 0 || midi > 127) continue;
        inst.samples[midi] = { sample: ours, pitch: pitch, loop: !!mod.samples[smp].loop };
        if (ne && ne[1] <= 127) song.samples[ours].initial = ne[1];
      }
    } else if ((t === 4 || t === 29 || (t === 5 && fi.useSample && !(mc[3] && mc[3].values.length))) && song.pcm.length) {
      inst = S.makeInstrument(name, { type: "sample", color: "#E879F9" });
      var pcm = song.pcm;
      inst.sample = fi.sample !== null && song._pcmOf[fi.sample] !== undefined ? song._pcmOf[fi.sample] : -1;
      inst.root = inst.sample >= 0 ? pcm[inst.sample].root : 60;
      if (fi.map) {
        var shift2 = fi.map.length === 180 ? -48 : 12, keyed = fi.version >= 152;
        var mapped = {}, differs = false;
        fi.map.forEach(function (e, k) {
          var s = song._pcmOf[e[1]], mk = k + shift2;
          if (e[1] === 0xffff || s === undefined || mk < 0 || mk > 127) return;
          var ntp = keyed ? e[0] + shift2 : mk;
          mapped[mk] = { sample: s, root: mk - ntp + pcm[s].root };
          if (s !== inst.sample || Math.abs(mapped[mk].root - inst.root) > 0.01) differs = true;
        });
        if (differs) inst.map = mapped;
      }
      if (fi.snes) inst.snes = { adsr: fi.snes.adsr, ar: fi.snes.ar, dr: fi.snes.dr, sl: fi.snes.sl, sr: fi.snes.sr, echo: false };
    } else if (t === 5 || t === 17 || t === 15 || (t === 2 && kinds.indexOf("gbwave") >= 0)) {
      var ty = t === 17 ? "n163" : (t === 15 ? "fds" : "wave");
      inst = S.makeInstrument(name, { type: ty, color: "#22D3EE" });
      var wv = waveOf();
      if (wv && wv.data.length) {
        var outMax = ty === "n163" ? 15 : (ty === "fds" ? 63 : 31);
        var vals = wv.data.map(function (v) { return clamp(Math.round(v / Math.max(1, wv.height) * outMax), 0, outMax); });
        if (ty === "fds") vals = resample(vals, 64);
        if (ty === "wave") vals = resample(vals, 32);
        if (ty === "n163") { var sz = clamp(Math.round(vals.length / 4) * 4 || 16, 4, 240); vals = resample(vals, sz); inst.n163WaveSize = sz; }
        inst.wave = S.makeEnvelope(vals);
      }
      if (ty === "fds" && fi.fds) {
        inst.fdsModSpeed = fi.fds.speed;
        inst.fdsModDepth = fi.fds.depth;
        inst.mod = S.makeEnvelope(fi.fds.table.map(function (v) { return clamp(v, -4, 3); }));
      }
    } else if (t === 6) {
      inst = S.makeInstrument(name, { type: "s5b", color: "#FBBF24" });
      if (mc[3] && mc[3].values.length) {
        if (mc[3].values.some(function (v) { return v & 4; })) warnings.push("the AY envelope in " + name + " was left out");
        inst.mixer = S.makeEnvelope(mc[3].values.map(function (v) { return (~v) & 3; }), mc[3].loop, mc[3].release);
      }
      if (mc[2] && mc[2].values.length) inst.noiseFreq = S.makeEnvelope(mc[2].values.map(function (v) { return clamp(v, 0, 31); }), mc[2].loop, mc[2].release);
    } else if (t === 12 || t === 26) {
      inst = S.makeInstrument(name, { type: "vrc6", color: "#FFB050" });
    } else {
      inst = S.makeInstrument(name, { color: "#78DC8C" });
    }
    var volKind = (t === 34 || t === 2 || t === 0 || !TYPE_KIND[t]) ? kind : TYPE_KIND[t];
    if (mc[0] && mc[0].values.length) inst.volume = S.makeEnvelope(mc[0].values.map(function (v) { return fromFurVol(volKind, v); }), mc[0].loop, mc[0].release);
    if (mc[1] && mc[1].values.length) {
      if (mc[1].values.some(function (v) { return v & 0x40000000; })) warnings.push("the fixed arpeggio in " + name + " was read as a relative one");
      inst.arpeggio = S.makeEnvelope(mc[1].values.map(function (v) { var x = v & 0x40000000 ? (v & 0x3fffffff) - 60 : v; return clamp(x, -48, 48); }), mc[1].loop, mc[1].release);
    }
    if (mc[2] && mc[2].values.length && t !== 6) {
      var noiseOnly = kinds.length && kinds.every(function (k) { return k === "noise" || k === "gbnoise"; });
      if (noiseOnly) inst.noiseMode = mc[2].values[0] ? 1 : 0;
      else inst.duty = S.makeEnvelope(mc[2].values.map(function (v) { return clamp(v, 0, inst.type === "vrc6" ? 7 : 3); }), mc[2].loop, mc[2].release);
    }
    if (mc[4] && mc[4].values.some(function (v) { return v !== 0; })) warnings.push("the pitch macro in " + name + " was left out");
    return inst;
  }

  function resample(vals, n) {
    if (vals.length === n) return vals;
    var out = [];
    for (var i = 0; i < n; i++) out.push(vals[Math.floor(i * vals.length / n)]);
    return out;
  }

  function furModuleToSong(mod) {
    var warnings = mod.warnings;
    var expansions = [], base = false, chanMap = [], n163Chans = 0;
    mod.chips.forEach(function (c, k) {
      var rel = RELATIVES[c.id];
      var key = BY_ID[c.id] || (rel && rel.key) || null;
      var map = rel ? rel.map : (key ? CHIPS[key].chans : []);
      if (!key) warnings.push("the Chip Studio has no chip 0x" + c.id.toString(16) + ": its " + c.channels + " channels were left out");
      else if (key === "base") base = true;
      else if (expansions.indexOf(key) < 0) expansions.push(key);
      if (rel && rel.note) warnings.push(rel.note);
      if (key === "n163") {
        var fl = mod.flags[k] || {};
        if (fl.channels !== undefined) n163Chans = clamp((parseInt(fl.channels, 10) || 0) + 1, 1, 8);
      }
      for (var i = 0; i < c.channels; i++) chanMap.push(map[i] || null);
    });
    if (!base && !expansions.length) throw new Error("none of this module's chips are in the Chip Studio");
    var speeds = (mod.speeds || [6]).filter(function (x) { return x > 0; });
    if (!speeds.length) speeds = [6];
    var song = S.makeSong({
      name: (mod.name || "furnace").toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 30) || "furnace",
      patternRows: clamp(mod.rows || 64, 1, 256), framesPerRow: speeds[0],
      rowsPerBeat: mod.hlA || 4, beatsPerBar: Math.max(1, Math.round((mod.hlB || 16) / (mod.hlA || 4))),
      groove: speeds.length > 1 && speeds.some(function (x) { return x !== speeds[0]; }) ? speeds : null,
      expansions: expansions, instruments: []
    });
    song.base = base;
    if (mod.hz && Math.abs(mod.hz - 60) > 0.5) warnings.push("the song ticks " + Math.round(mod.hz * 100) / 100 + " times a second; the Chip Studio plays it at 60");
    if (mod.arpSpeed > 1) warnings.push("the arpeggio speed of " + mod.arpSpeed + " ticks was read as 1");
    mod.chips.forEach(function (c, k) {
      var key = BY_ID[c.id] || (RELATIVES[c.id] && RELATIVES[c.id].key);
      var fl = mod.flags[k] || {};
      if (key === "ym2612" && (fl.ladderEffect === "false" || c.id === 0xbe || c.id === 0xbd)) song.genesisChip = "ym3438";
      if (key === "amiga") {
        if (fl.stereoSep !== undefined) song.amigaSeparation = Math.round(clamp(parseInt(fl.stereoSep, 10) || 0, 0, 127) * 100 / 127);
        if (fl.chipType === "1") song.amigaFilter = "a1200";
      }
    });

    song.pcm = [];
    song.samples = [];
    song._pcmOf = {};
    song._dpcmOf = {};
    mod.samples.forEach(function (s, k) {
      if (s.dpcm) {
        song._dpcmOf[k] = song.samples.length;
        song.samples.push(S.makeSample(s.name || "dpcm", s.dpcm, 64));
        s.loop = s.loopStart >= 0 && s.loopEnd > s.loopStart;
        return;
      }
      var rootNote = 60 - 12 * Math.log(Math.max(1, s.c4) / Math.max(1, s.rate)) / Math.LN2;
      var n = s.data ? s.data.length : 0;
      var loop = s.loopStart >= 0 && s.loopEnd > s.loopStart;
      s.loop = loop;
      song._pcmOf[k] = song.pcm.length;
      song.pcm.push(C16().makePcm(s.name || "sample", s.data || new Float32Array(1), s.rate || 32000, {
        root: Math.round(rootNote * 100) / 100,
        loopStart: loop ? s.loopStart : -1,
        loopEnd: loop ? Math.min(n, s.loopEnd) : -1
      }));
    });

    var kindsOf = {};
    Object.keys(mod.patterns).forEach(function (fc) {
      var ch = chanMap[fc];
      if (!ch) return;
      var kind = S.channelKind(ch), pats = mod.patterns[fc];
      Object.keys(pats).forEach(function (pi) {
        (pats[pi] || []).forEach(function (cell) {
          if (cell && cell.ins !== undefined) { var l = (kindsOf[cell.ins] = kindsOf[cell.ins] || []); if (l.indexOf(kind) < 0) l.push(kind); }
        });
      });
    });
    song.instruments = mod.ins.map(function (fi, idx) { return makeInstrument(fi, idx, kindsOf[idx] || [], song, mod, warnings); });
    if (!song.instruments.length) song.instruments = S.presetInstruments();

    function arpFor(x, y) {
      var key = x + "," + y;
      for (var i = 0; i < song.arpeggios.length; i++) if (song.arpeggios[i]._key === key) return i;
      var vals = [0, x];
      if (y) vals.push(y);
      song.arpeggios.push({ name: "0" + x.toString(16).toUpperCase() + y.toString(16).toUpperCase(), color: "#FFB050", env: S.makeEnvelope(vals, 0), _key: key });
      return song.arpeggios.length - 1;
    }

    var ordLen = mod.ordLen, loopPoint = 0, loops = true;
    outer:
    for (var o = 0; o < mod.ordLen; o++) {
      for (var fc = 0; fc < chanMap.length; fc++) {
        var rowsF = mod.patterns[fc] && mod.order[fc] ? mod.patterns[fc][mod.order[fc][o]] : null;
        if (!rowsF) continue;
        for (var rr = 0; rr < rowsF.length; rr++) {
          var cellF = rowsF[rr];
          if (!cellF) continue;
          for (var q = 0; q < cellF.fx.length; q++) {
            var code = cellF.fx[q][0], val = cellF.fx[q][1] < 0 ? 0 : cellF.fx[q][1];
            if (code === 0x0b || code === 0xff) {
              if (rr < mod.rows - 1) warnings.push("the song jumps before the end of a pattern; the Chip Studio plays the pattern to its end");
              ordLen = o + 1;
              if (code === 0xff) loops = false; else loopPoint = val <= o ? val : 0;
              break outer;
            }
          }
        }
      }
    }
    song.loop = loops;
    song.loopPoint = loopPoint;

    var chans = S.channelsFor(song);
    if (expansions.indexOf("n163") >= 0) {
      if (!n163Chans) {
        n163Chans = 1;
        chanMap.forEach(function (ch, f) { if (ch && /^n163w/.test(ch) && mod.patterns[f] && Object.keys(mod.patterns[f]).length) n163Chans = Math.max(n163Chans, parseInt(ch.slice(5), 10)); });
      }
      song.n163Channels = n163Chans;
      chans = S.channelsFor(song);
    }

    song.patterns = {};
    chans.forEach(function (ch) { song.patterns[ch] = []; });
    var state = {};
    chans.forEach(function (ch) { state[ch] = { ins: 0, vol: null, arp: null, legato: false, note: null }; });
    var made = {}, unknown = {};
    song.order = [];
    for (o = 0; o < ordLen; o++) {
      var entry = {};
      chans.forEach(function (ch) {
        var fcx = chanMap.indexOf(ch);
        var p = fcx >= 0 && mod.order[fcx] ? mod.order[fcx][o] : -1;
        var key = ch + ":" + p + ":" + JSON.stringify(state[ch]);
        if (made[key]) {
          entry[ch] = made[key].index;
          state[ch] = JSON.parse(made[key].after);
          return;
        }
        var kind = S.channelKind(ch), pat = S.emptyPattern(song.patternRows);
        var srcRows = fcx >= 0 && mod.patterns[fcx] ? mod.patterns[fcx][p] : null;
        var st = JSON.parse(JSON.stringify(state[ch]));
        if (srcRows) srcRows.forEach(function (fcell, row) {
          if (!fcell || row >= song.patternRows) return;
          var volBefore = st.vol;
          var cell = { note: null, instrument: st.ins, volume: null };
          var fx = fcell.fx || [];
          if (fcell.ins !== undefined) st.ins = cell.instrument = Math.min(fcell.ins, song.instruments.length - 1);
          if (fcell.vol !== undefined) st.vol = fcell.vol;
          fx.forEach(function (e) {
            var c = e[0], v = e[1] < 0 ? 0 : e[1];
            if (c === 0x00) st.arp = v ? arpFor((v >> 4) & 15, v & 15) : null;
            else if (c === 0xea) st.legato = !!v;
          });
          var isNote = fcell.note !== undefined && fcell.note < 180;
          if (fcell.note === 180) cell.note = S.NOTE_CUT;
          else if (fcell.note === 181 || fcell.note === 182) cell.note = S.NOTE_OFF;
          else if (isNote) cell.note = clamp(fromFurNote(fcell.note), 0, 127);
          if (isNote) {
            var v15 = st.vol === null ? 15 : fromFurVol(kind, st.vol);
            if (v15 !== 15 || fcell.vol !== undefined) cell.volume = v15;
            if (st.arp !== null) cell.arp = st.arp;
            if (st.legato && st.note !== null) cell.legato = true;
          } else if (fcell.vol !== undefined) cell.volume = fromFurVol(kind, fcell.vol);
          fx.forEach(function (e) {
            var c = e[0], v = e[1] < 0 ? 0 : e[1];
            switch (c) {
              case 0x00: case 0xea: case 0x0b: case 0xff: break;
              case 0x03:
                if (isNote && v > 0 && st.note !== null) { cell.slide = cell.note; cell.note = st.note; cell.legato = true; }
                break;
              case 0xe1: case 0xe2:
                if (isNote && (v & 15)) cell.slide = clamp(cell.note + (c === 0xe1 ? 1 : -1) * (v & 15), 0, 127);
                break;
              case 0x01: case 0x02:
                if (isNote && v) {
                  var span = rowsToNext(srcRows, row, song.patternRows) * song.framesPerRow;
                  cell.slide = clamp(cell.note + (c === 0x01 ? 1 : -1) * Math.round(v * span / 32), 0, 127);
                }
                break;
              case 0x04: var vb = vibFromFur(v); cell.vibSpeed = vb.speed; cell.vibDepth = vb.depth; break;
              case 0x08: cell.pan = panFromFur(v); break;
              case 0x80: cell.pan = clamp(Math.round((v - 128) / 128 * 64), -64, 64); break;
              case 0x0a: case 0xfa: if (v) cell.volSlide = (v >> 4) ? 15 : 0; break;
              case 0xf3: if (v) cell.volSlide = 15; break;
              case 0xf4: if (v) cell.volSlide = 0; break;
              case 0xd3: case 0xd4:
                if (fcell.vol !== undefined) { cell.volSlide = fromFurVol(kind, fcell.vol); cell.volume = volBefore === null ? 15 : fromFurVol(kind, volBefore); }
                break;
              case 0x09: case 0x0f: if (v && !cell.speed) cell.speed = clamp(v, 1, 31); break;
              case 0xe5: cell.fine = clamp(Math.round((v - 0x80) / 2), -64, 63); break;
              case 0xec: if (v) cell.cut = v; break;
              case 0xed: if (v) cell.delay = v; break;
              case 0x12:
                if (kind === "pulse" || kind === "vrc6pulse" || kind === "gbpulse") cell.duty = v;
                else if (kind === "fds") cell.modSpeed = ((v & 15) << 8) | ((cell.modSpeed || 0) & 255);
                else if (kind !== "snes") unknown[c] = true;
                break;
              case 0x11: if (kind === "fds") cell.modDepth = clamp(v, 0, 63); else unknown[c] = true; break;
              case 0x13: if (kind === "fds") cell.modSpeed = ((cell.modSpeed || 0) & 0xf00) | v; else unknown[c] = true; break;
              case 0x10: if (!isFm(kind)) unknown[c] = true; break;
              default:
                if (kind === "snes" && (c === 0x18 || c === 0x19 || c === 0x1a || c === 0x1b || c === 0x1c || (c >= 0x30 && c <= 0x37))) {
                  var ec = song.snesEcho || (song.snesEcho = { on: false, delay: 5, feedback: 70, volL: 40, volR: 40, fir: [127, 0, 0, 0, 0, 0, 0, 0] });
                  var sv = v > 127 ? v - 256 : v;
                  if (c === 0x18) ec.on = !!v;
                  else if (c === 0x19) ec.delay = clamp(v, 0, 15);
                  else if (c === 0x1a) ec.volL = sv;
                  else if (c === 0x1b) ec.volR = sv;
                  else if (c === 0x1c) ec.feedback = sv;
                  else ec.fir[c - 0x30] = sv;
                } else unknown[c] = true;
            }
          });
          if (fx.some(function (e) { return e[0] === 0x12; }) && kind === "snes" && isNote) {
            var inst = song.instruments[cell.instrument];
            if (inst && inst.snes) inst.snes.echo = fx.some(function (e) { return e[0] === 0x12 && e[1] > 0; });
          }
          if (isNote) st.note = cell.slide !== undefined ? cell.slide : cell.note;
          if (fcell.note === 180 || fcell.note === 181) st.note = null;
          if (cell.note === null && cell.volume === null && Object.keys(cell).length <= 3) return;
          if (!S.isNote(cell)) delete cell.instrument;
          pat[row] = cell;
        });
        song.patterns[ch].push(pat);
        var index = song.patterns[ch].length - 1;
        made[key] = { index: index, after: JSON.stringify(st) };
        entry[ch] = index;
        state[ch] = st;
      });
      song.order.push(entry);
    }
    var codes = Object.keys(unknown).map(function (c) { return ("0" + Number(c).toString(16).toUpperCase()).slice(-2); });
    if (codes.length) warnings.push("effects the Chip Studio does not have were left out: " + codes.join(", "));
    song.arpeggios.forEach(function (a) { delete a._key; });
    delete song._pcmOf;
    delete song._dpcmOf;
    if (!song.pcm.length) delete song.pcm;
    if (!song.samples.length) song.samples = null;
    chans.forEach(function (ch) { if (!song.patterns[ch].length) song.patterns[ch].push(S.emptyPattern(song.patternRows)); });
    S.normalizeSong(song);
    song.furWarnings = warnings.slice(0, 24);
    return song;
  }

  var ChipFur = {
    songToFur: songToFur,
    readFur: readFur,
    parseFur: parseFur,
    CHIPS: CHIPS,
    VERSION: VERSION,
    toFurNote: toFurNote,
    fromFurNote: fromFurNote,
    toFurVol: toFurVol,
    fromFurVol: fromFurVol,
    vibToFur: vibToFur,
    vibFromFur: vibFromFur,
    panToFur: panToFur,
    panFromFur: panFromFur
  };
  root.ChipFur = ChipFur;
  if (typeof module === "object" && module.exports) module.exports = ChipFur;
})(typeof window !== "undefined" ? window : globalThis);

