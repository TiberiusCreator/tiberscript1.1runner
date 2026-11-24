(function (root) {
  "use strict";


  var CHANNELS = ["pulse1", "pulse2", "triangle", "noise"];

  var BASE_CHANNELS = [
    { id: "pulse1", label: "Pulse 1", short: "SQ1", kind: "pulse", chip: "2a03" },
    { id: "pulse2", label: "Pulse 2", short: "SQ2", kind: "pulse", chip: "2a03" },
    { id: "triangle", label: "Triangle", short: "TRI", kind: "triangle", chip: "2a03" },
    { id: "noise", label: "Noise", short: "NOI", kind: "noise", chip: "2a03" },
    { id: "dpcm", label: "DPCM", short: "DMC", kind: "dpcm", chip: "2a03" }
  ];

  var EXPANSIONS = {
    vrc6: {
      label: "Konami VRC6", short: "VRC6",
      channels: [
        { id: "vrc6p1", label: "VRC6 Pulse 1", short: "V1", kind: "vrc6pulse" },
        { id: "vrc6p2", label: "VRC6 Pulse 2", short: "V2", kind: "vrc6pulse" },
        { id: "vrc6saw", label: "VRC6 Saw", short: "SAW", kind: "saw" }
      ]
    },
    vrc7: {
      label: "Konami VRC7 (FM)", short: "VRC7",
      channels: [1, 2, 3, 4, 5, 6].map(function (i) {
        return { id: "fm" + i, label: "VRC7 FM " + i, short: "FM" + i, kind: "fm" };
      })
    },
    fds: {
      label: "Famicom Disk System", short: "FDS",
      channels: [{ id: "fds", label: "FDS Wave", short: "FDS", kind: "fds" }]
    },
    mmc5: {
      label: "Nintendo MMC5", short: "MMC5",
      channels: [
        { id: "mmc5p1", label: "MMC5 Pulse 1", short: "M1", kind: "pulse" },
        { id: "mmc5p2", label: "MMC5 Pulse 2", short: "M2", kind: "pulse" }
      ]
    },
    n163: {
      label: "Namco 163", short: "N163",
      channels: [1, 2, 3, 4, 5, 6, 7, 8].map(function (i) {
        return { id: "n163w" + i, label: "N163 Wave " + i, short: "N" + i, kind: "n163" };
      })
    },
    s5b: {
      label: "Sunsoft 5B", short: "S5B",
      channels: [1, 2, 3].map(function (i) {
        return { id: "s5b" + i, label: "S5B Square " + i, short: "5B" + i, kind: "s5b" };
      })
    }
  };
  var EXPANSION_ORDER = ["vrc6", "vrc7", "fds", "mmc5", "n163", "s5b"];
  EXPANSION_ORDER.forEach(function (x) { EXPANSIONS[x].bits = 8; });

  var CHANNEL_LABELS = {};
  var CHANNEL_INFO = {};
  BASE_CHANNELS.forEach(function (c) { CHANNEL_LABELS[c.id] = c.label; CHANNEL_INFO[c.id] = c; });
  EXPANSION_ORDER.forEach(function (x) {
    EXPANSIONS[x].channels.forEach(function (c) {
      c.chip = x;
      CHANNEL_LABELS[c.id] = c.label;
      CHANNEL_INFO[c.id] = c;
    });
  });

  function registerChip(id, def) {
    EXPANSIONS[id] = def;
    if (EXPANSION_ORDER.indexOf(id) < 0) EXPANSION_ORDER.push(id);
    def.channels.forEach(function (c) {
      c.chip = id;
      CHANNEL_LABELS[c.id] = c.label;
      CHANNEL_INFO[c.id] = c;
    });
  }

  function channelsFor(song) {
    var out = (song && song.base === false) ? [] : BASE_CHANNELS.map(function (c) { return c.id; });
    var exp = (song && song.expansions) || [];
    EXPANSION_ORDER.forEach(function (x) {
      if (exp.indexOf(x) < 0) return;
      var def = EXPANSIONS[x];
      var list = def.channels;
      var n = list.length;
      if (x === "n163") n = clamp((song && song.n163Channels) || 4, 1, 8);
      else if (def.count) n = clamp(def.count(song), 1, list.length);
      for (var i = 0; i < n; i++) out.push(list[i].id);
    });
    return out;
  }

  function channelKind(id) { return CHANNEL_INFO[id] ? CHANNEL_INFO[id].kind : "pulse"; }

  var DUTY_CYCLES = [0.125, 0.25, 0.5, 0.75];
  var DUTY_LABELS = ["12.5%", "25%", "50%", "75%"];

  var NOISE_PERIODS = [4, 8, 16, 32, 64, 96, 128, 160, 202, 254, 380, 508, 762, 1016, 2034, 4068];
  var DMC_PERIODS = [428, 380, 340, 320, 286, 254, 226, 214, 190, 160, 142, 128, 106, 84, 72, 54];
  var CPU_CLOCK = 1789773;

  var FRAME_RATE = 60;
  var MAX_VOLUME = 15;

  var CHANNEL_GAIN = {
    pulse: 0.5, triangle: 0.785, noise: 0.461, dpcm: 0.6,
    vrc6pulse: 0.569, saw: 0.794, fm: 1.64, fds: 0.517, n163: 3.35, s5b: 0.889
  };
  var MASTER_GAIN = 0.42;


  var KINDS = {};
  var BUS_TYPES = {};
  function registerKind(kind, def) {
    KINDS[kind] = def;
    if (def.gain !== undefined) CHANNEL_GAIN[kind] = def.gain;
  }
  function registerBus(name, ctor) { BUS_TYPES[name] = ctor; }

  function panLeft(p) { return p <= 0 ? 1 : Math.max(0, (64 - p) / 64); }
  function panRight(p) { return p >= 0 ? 1 : Math.max(0, (64 + p) / 64); }


  var NOTE_NAMES = ["C-", "C#", "D-", "D#", "E-", "F-", "F#", "G-", "G#", "A-", "A#", "B-"];
  var PLAIN_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

  function noteName(midi) {
    if (midi === null || midi === undefined) return "---";
    var n = NOTE_NAMES[((midi % 12) + 12) % 12];
    var oct = Math.floor(midi / 12) - 1;
    return n + oct;
  }

  function plainNoteName(midi) {
    return PLAIN_NAMES[((midi % 12) + 12) % 12] + (Math.floor(midi / 12) - 1);
  }

  function isBlackKey(midi) {
    var n = ((midi % 12) + 12) % 12;
    return n === 1 || n === 3 || n === 6 || n === 8 || n === 10;
  }

  function noteFrequency(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }


  function makeEnvelope(values, loop, release) {
    return {
      values: values ? values.slice() : [],
      loop: (loop === undefined || loop === null) ? -1 : loop,
      release: (release === undefined || release === null) ? -1 : release
    };
  }

  function envelopeIndex(env, t, released) {
    if (!env || !env.values) return -1;
    var n = env.values.length;
    if (n === 0) return -1;

    if (!released || env.release < 0) {
      var end = (env.release >= 0 && env.release < n) ? env.release : n;
      if (t < end) return t;
      if (env.loop >= 0 && env.loop < end) {
        var span = end - env.loop;
        return env.loop + ((t - env.loop) % span);
      }
      return end - 1;
    }

    var start = (env.release >= 0 && env.release < n) ? env.release : n - 1;
    var i = start + t;
    if (i < n) return i;
    if (env.loop >= start && env.loop < n) return env.loop + ((i - env.loop) % (n - env.loop));
    return n - 1;
  }

  function envelopeValue(env, t, released, fallback) {
    var i = envelopeIndex(env, t, released);
    if (i < 0) return fallback;
    return env.values[i];
  }


  var WAVE_PRESETS = ["sine", "triangle", "sawtooth", "square50", "square25", "flat"];

  function makeWave(preset, size, max) {
    var out = [];
    for (var i = 0; i < size; i++) {
      var p = i / size, v;
      switch (preset) {
        case "triangle": v = p < 0.5 ? p * 2 : 2 - p * 2; break;
        case "sawtooth": v = p; break;
        case "square50": v = p < 0.5 ? 1 : 0; break;
        case "square25": v = p < 0.25 ? 1 : 0; break;
        case "flat": v = 0.5; break;
        default: v = 0.5 + 0.5 * Math.sin(p * Math.PI * 2);
      }
      out.push(Math.round(v * max));
    }
    return out;
  }


  var VRC7_PATCHES = [
    { name: "Custom", regs: [0x21, 0x21, 0x0e, 0x00, 0xf2, 0xf2, 0x24, 0x13] },
    { name: "Bell", regs: [0x03, 0x21, 0x05, 0x06, 0xe8, 0x81, 0x42, 0x27] },
    { name: "Guitar", regs: [0x13, 0x41, 0x14, 0x0d, 0xd8, 0xf6, 0x23, 0x12] },
    { name: "Piano", regs: [0x11, 0x11, 0x08, 0x08, 0xfa, 0xb2, 0x20, 0x12] },
    { name: "Flute", regs: [0x31, 0x61, 0x0c, 0x07, 0xa8, 0x64, 0x61, 0x27] },
    { name: "Clarinet", regs: [0x32, 0x21, 0x1e, 0x06, 0xe1, 0x76, 0x01, 0x28] },
    { name: "Rattling bell", regs: [0x02, 0x01, 0x06, 0x00, 0xa3, 0xe2, 0xf4, 0xf4] },
    { name: "Trumpet", regs: [0x21, 0x61, 0x1d, 0x07, 0x82, 0x81, 0x11, 0x07] },
    { name: "Reed organ", regs: [0x23, 0x21, 0x22, 0x17, 0xa2, 0x72, 0x01, 0x17] },
    { name: "Soft bell", regs: [0x35, 0x11, 0x25, 0x00, 0x40, 0x73, 0x72, 0x01] },
    { name: "Xylophone", regs: [0xb5, 0x01, 0x0f, 0x0f, 0xa8, 0xa5, 0x51, 0x02] },
    { name: "Vibraphone", regs: [0x17, 0xc1, 0x24, 0x07, 0xf8, 0xf8, 0x22, 0x12] },
    { name: "Brass", regs: [0x71, 0x23, 0x11, 0x06, 0x65, 0x74, 0x18, 0x16] },
    { name: "Bass guitar", regs: [0x01, 0x02, 0xd3, 0x05, 0xc9, 0x95, 0x03, 0x02] },
    { name: "Synthesizer", regs: [0x61, 0x63, 0x0c, 0x00, 0x94, 0xc0, 0x33, 0xf6] },
    { name: "Chorus", regs: [0x21, 0x72, 0x0d, 0x00, 0xc1, 0xd5, 0x56, 0x06] }
  ];
  var FM_MULT = [0.5, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 12, 12, 15, 15];

  function fmParams(inst) {
    var p = inst.fmPatch || 0;
    var regs = (p === 0 && inst.fmRegs && inst.fmRegs.length === 8) ? inst.fmRegs : VRC7_PATCHES[clamp(p, 0, 15)].regs;
    function op(r0, arByte, slrrByte) {
      return {
        am: (r0 >> 7) & 1, vib: (r0 >> 6) & 1, sustained: (r0 >> 5) & 1,
        mult: FM_MULT[r0 & 15],
        ar: (arByte >> 4) & 15, dr: arByte & 15, sl: (slrrByte >> 4) & 15, rr: slrrByte & 15
      };
    }
    return {
      mod: op(regs[0], regs[4], regs[6]),
      car: op(regs[1], regs[5], regs[7]),
      modLevel: Math.pow(10, -0.75 * (regs[2] & 63) / 20),
      carRect: (regs[3] >> 4) & 1,
      modRect: (regs[3] >> 3) & 1,
      feedback: regs[3] & 7
    };
  }

  function fmAttackTime(r) { return r === 0 ? Infinity : 2.6 * Math.pow(2, -(r - 1) * 0.62); }
  function fmDecayTime(r) { return r === 0 ? Infinity : 11 * Math.pow(2, -(r - 1) * 0.6); }


  var INSTRUMENT_TYPES = ["2a03", "vrc6", "vrc7", "fds", "n163", "s5b", "dpcm"];
  var INSTRUMENT_TYPE_LABELS = {
    "2a03": "2A03", vrc6: "VRC6", vrc7: "VRC7 FM", fds: "FDS", n163: "N163", s5b: "S5B", dpcm: "DPCM"
  };

  function makeInstrument(name, opts) {
    opts = opts || {};
    var type = opts.type || "2a03";
    var inst = {
      name: name || "instrument",
      type: type,
      color: opts.color || "#78DC8C",
      volume: makeEnvelope(opts.volume || [15], opts.volumeLoop, opts.volumeRelease),
      arpeggio: makeEnvelope(opts.arpeggio || [], opts.arpeggioLoop, opts.arpeggioRelease),
      pitch: makeEnvelope(opts.pitch || [], opts.pitchLoop, opts.pitchRelease),
      duty: makeEnvelope(opts.duty || [type === "vrc6" ? 7 : 2], opts.dutyLoop, opts.dutyRelease),
      pitchRelative: !!opts.pitchRelative,
      noisePeriod: opts.noisePeriod === undefined ? 4 : opts.noisePeriod,
      noiseMode: opts.noiseMode === undefined ? 0 : opts.noiseMode,
      noiseTracksNote: !!opts.noiseTracksNote,
      vibratoDepth: opts.vibratoDepth || 0,
      vibratoSpeed: opts.vibratoSpeed || 0
    };
    if (opts.wave) inst.wave = makeEnvelope(opts.wave, opts.waveLoop, -1);
    if (type === "fds") {
      if (!inst.wave) inst.wave = makeEnvelope(makeWave(opts.wavePreset || "sine", 64, 63));
      inst.mod = makeEnvelope(opts.mod || zeros(32));
      inst.fdsModSpeed = opts.fdsModSpeed || 0;
      inst.fdsModDepth = opts.fdsModDepth || 0;
      inst.fdsModDelay = opts.fdsModDelay || 0;
    }
    if (type === "n163") {
      var size = opts.n163WaveSize || 16;
      inst.n163WaveSize = size;
      if (!inst.wave) inst.wave = makeEnvelope(makeWave(opts.wavePreset || "sine", size, 15));
    }
    if (type === "vrc7") {
      inst.fmPatch = opts.fmPatch === undefined ? 1 : opts.fmPatch;
      inst.fmRegs = (opts.fmRegs || VRC7_PATCHES[0].regs).slice();
    }
    if (type === "s5b") {
      inst.s5bNoise = !!opts.s5bNoise;
      inst.s5bNoisePeriod = opts.s5bNoisePeriod === undefined ? 8 : opts.s5bNoisePeriod;
    }
    if (type === "dpcm") {
      inst.samples = opts.samples || {};
      inst.dpcmSample = opts.dpcmSample === undefined ? -1 : opts.dpcmSample;
    }
    return inst;
  }

  function zeros(n) { var a = []; for (var i = 0; i < n; i++) a.push(0); return a; }

  function cloneInstrument(inst) {
    return JSON.parse(JSON.stringify(inst));
  }


  function makeSample(name, bytes, initial) {
    return { name: name || "sample", data: bytesToHex(bytes || []), initial: initial === undefined ? 64 : initial };
  }

  function bytesToHex(bytes) {
    var s = "";
    for (var i = 0; i < bytes.length; i++) s += (bytes[i] < 16 ? "0" : "") + bytes[i].toString(16);
    return s;
  }

  function hexToBytes(hex) {
    hex = hex || "";
    var out = new Uint8Array(Math.floor(hex.length / 2));
    for (var i = 0; i < out.length; i++) out[i] = parseInt(hex.substr(i * 2, 2), 16) || 0;
    return out;
  }

  var dmcCache = {};
  function decodeSample(sample) {
    var key = sample.data + "@" + sample.initial;
    if (dmcCache[key]) return dmcCache[key];
    var bytes = hexToBytes(sample.data);
    var out = new Uint8Array(bytes.length * 8);
    var level = clamp(sample.initial === undefined ? 64 : sample.initial, 0, 127);
    for (var i = 0; i < bytes.length; i++) {
      for (var b = 0; b < 8; b++) {
        if ((bytes[i] >> b) & 1) { if (level <= 125) level += 2; } else if (level >= 2) level -= 2;
        out[i * 8 + b] = level;
      }
    }
    dmcCache[key] = out;
    return out;
  }

  function encodeSample(samples, sampleRate, pitchIndex, gain) {
    pitchIndex = pitchIndex === undefined ? 15 : pitchIndex;
    gain = gain || 1;
    var dmcRate = CPU_CLOCK / DMC_PERIODS[pitchIndex];
    var n = Math.floor(samples.length * dmcRate / sampleRate);
    n = Math.min(n, 4081 * 8);
    var bytes = [];
    var level = 64, cur = 0, bit = 0;
    var peak = 0;
    for (var p = 0; p < samples.length; p++) peak = Math.max(peak, Math.abs(samples[p]));
    var scale = peak > 0 ? (0.98 / peak) * gain : 1;
    for (var i = 0; i < n; i++) {
      var pos = i * sampleRate / dmcRate;
      var i0 = Math.floor(pos), f = pos - i0;
      var a = samples[i0] || 0, b2 = samples[i0 + 1] || 0;
      var target = 64 + (a + (b2 - a) * f) * scale * 63;
      var up = target > level;
      if (up) { if (level <= 125) level += 2; } else if (level >= 2) level -= 2;
      if (up) cur |= (1 << bit);
      bit++;
      if (bit === 8) { bytes.push(cur); cur = 0; bit = 0; }
    }
    if (bit > 0) bytes.push(cur);
    while (bytes.length < 1 || (bytes.length - 1) % 16 !== 0) bytes.push(0x55);
    if (bytes.length > 4081) bytes.length = 4081;
    return bytes;
  }

  var KIT = ["kick", "snare", "tom hi", "tom lo", "clap", "timpani", "slap bass", "orch hit", "conga", "crash"];

  function kitSample(name) {
    var rate = 33144, dur = 0.25, out;
    var seed = 12345;
    function noise() { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed / 0x3fffffff) - 1; }
    function make(seconds, fn) {
      var n = Math.floor(seconds * rate);
      var a = new Float32Array(n), ph = 0;
      for (var i = 0; i < n; i++) {
        var t = i / rate;
        var r = fn(t, ph);
        a[i] = r.v;
        ph = r.ph;
      }
      return a;
    }
    switch (name) {
      case "kick":
        out = make(0.22, function (t, ph) {
          var f = 45 + 160 * Math.exp(-t * 28);
          ph += f / rate;
          return { v: Math.sin(ph * 6.2832) * Math.exp(-t * 14), ph: ph };
        });
        break;
      case "snare":
        out = make(0.2, function (t, ph) {
          ph += 190 / rate;
          return { v: (Math.sin(ph * 6.2832) * 0.5 * Math.exp(-t * 30) + noise() * Math.exp(-t * 16)), ph: ph };
        });
        break;
      case "tom hi": case "tom lo": case "conga":
        var base = name === "tom hi" ? 190 : name === "tom lo" ? 110 : 320;
        out = make(0.26, function (t, ph) {
          var f = base * (1 + 0.6 * Math.exp(-t * 20));
          ph += f / rate;
          return { v: Math.sin(ph * 6.2832) * Math.exp(-t * (name === "conga" ? 18 : 9)), ph: ph };
        });
        break;
      case "clap":
        out = make(0.22, function (t, ph) {
          var env = 0;
          [0, 0.012, 0.024].forEach(function (s) { if (t >= s) env = Math.max(env, Math.exp(-(t - s) * 60)); });
          env = Math.max(env, t > 0.03 ? 0.5 * Math.exp(-(t - 0.03) * 12) : 0);
          return { v: noise() * env, ph: ph };
        });
        break;
      case "timpani":
        out = make(0.5, function (t, ph) {
          ph += 90 * (1 + 0.05 * Math.exp(-t * 8)) / rate;
          return { v: Math.sin(ph * 6.2832) * Math.exp(-t * 4) + noise() * 0.2 * Math.exp(-t * 40), ph: ph };
        });
        break;
      case "slap bass":
        out = make(0.3, function (t, ph) {
          ph += 82.4 / rate;
          var s = Math.sin(ph * 6.2832) + 0.5 * Math.sin(ph * 12.566) + 0.25 * Math.sin(ph * 18.85);
          return { v: s * 0.6 * Math.exp(-t * 7), ph: ph };
        });
        break;
      case "orch hit":
        out = make(0.4, function (t, ph) {
          ph += 1 / rate;
          var s = 0;
          [130.8, 164.8, 196, 261.6, 329.6, 392].forEach(function (f, k) {
            s += ((ph * f + k * 0.13) % 1 < 0.5 ? 1 : -1) / 6;
          });
          return { v: s * Math.exp(-t * 6) + noise() * 0.15 * Math.exp(-t * 30), ph: ph };
        });
        break;
      case "crash":
        out = make(0.5, function (t, ph) { return { v: noise() * Math.exp(-t * 5), ph: ph }; });
        break;
      default:
        out = new Float32Array(rate * dur);
    }
    return makeSample(name, encodeSample(out, rate, 15));
  }

  var kitCache = null;
  function kitSamples() {
    if (!kitCache) kitCache = KIT.map(kitSample);
    return JSON.parse(JSON.stringify(kitCache));
  }


  function polyBlep(t, dt) {
    if (dt <= 0) return 0;
    if (t < dt) { t /= dt; return t + t - t * t - 1; }
    if (t > 1 - dt) { t = (t - 1) / dt; return t * t + t + t + 1; }
    return 0;
  }


  function Voice(channel) {
    this.channel = channel;
    this.kind = channelKind(channel);
    this.active = false;
    this.tick = 0;
    this.releaseTick = 0;
    this.released = false;
    this.note = 60;
    this.instrument = null;
    this.volumeScale = 1;
    this.samples = null;

    this.phase = 0;
    this.reg = 1;
    this.counter = 0;
    this.fm = null;

    this.pan = 0;
    this.panL = 1;
    this.panR = 1;

    this.resetEffects();
    this.K = KINDS[this.kind] || null;
    if (this.K && this.K.init) this.K.init(this);
  }

  Voice.prototype.resetEffects = function () {
    this.fine = 0;
    this.vibSpeed = 0;
    this.vibDepth = 0;
    this.vibPhase = 0;
    this.dutyOverride = -1;
    this.arp = null;
    this.arpTick = 0;
    this.slide = null;
    this.volSlide = null;
    this.pitchAcc = 0;
    this.modCounter = 0;
    this.modPos = 0;
    this.modDepthOverride = -1;
    this.modSpeedOverride = -1;
  };

  Voice.prototype.noteOn = function (note, instrument, volumeScale, legato) {
    var restart = !legato || !this.active || this.instrument !== instrument;
    this.active = true;
    this.note = note;
    this.instrument = instrument;
    if (volumeScale !== undefined && volumeScale !== null) this.volumeScale = volumeScale;
    if (!restart) {
      this.released = false;
      if (this.K && this.K.noteOn) this.K.noteOn(this, false);
      return;
    }
    this.tick = 0;
    this.releaseTick = 0;
    this.released = false;
    this.arpTick = 0;
    this.pitchAcc = 0;
    this.modCounter = 0;
    this.modPos = 0;
    if (this.kind === "dpcm") this.startSample(note, instrument);
    if (this.kind === "fm") this.startFm(instrument);
    if (this.kind === "noise") this.noiseStart = true;
    if (this.K && this.K.noteOn) this.K.noteOn(this, true);
  };

  Voice.prototype.noteOff = function () {
    if (!this.active) return;
    if (this.K && this.K.noteOff && this.K.noteOff(this)) return;
    var inst = this.instrument;
    if (this.kind === "fm") { this.released = true; this.releaseTick = 0; if (this.fm) this.fm.keyOff = true; return; }
    if (inst && inst.volume && inst.volume.release >= 0) {
      this.released = true;
      this.releaseTick = 0;
    } else if (this.kind === "dpcm") {
      this.released = true;
    } else {
      this.active = false;
    }
  };

  Voice.prototype.setPan = function (p) {
    this.pan = clamp(p | 0, -64, 64);
    if (this.K && this.K.pan) { this.K.pan(this); return; }
    this.panL = panLeft(this.pan);
    this.panR = panRight(this.pan);
  };

  Voice.prototype.envelopeDone = function () {
    var inst = this.instrument;
    if (!inst || !inst.volume) return false;
    var t = this.released ? this.releaseTick : this.tick;
    var vol = envelopeValue(inst.volume, t, this.released, MAX_VOLUME);
    if (vol > 0 || (inst.volume.loop >= 0 && !this.released)) return false;
    return envelopeIndex(inst.volume, t, this.released) >= inst.volume.values.length - 1;
  };

  Voice.prototype.cut = function () {
    this.active = false;
    this.slide = null;
    if (this.K && this.K.cut) this.K.cut(this);
  };


  Voice.prototype.startSample = function (note, inst) {
    this.dmc = null;
    var samples = this.samples || [];
    if (!inst) return;
    var map = inst.samples && inst.samples[note];
    var sIndex, pitch, loop = false;
    if (map && map.sample >= 0) {
      sIndex = map.sample; pitch = map.pitch === undefined ? 15 : map.pitch; loop = !!map.loop;
    } else if (inst.dpcmSample !== undefined && inst.dpcmSample >= 0) {
      sIndex = inst.dpcmSample;
      pitch = clamp(15 - (72 - note), 0, 15);
    } else {
      sIndex = ((note - 48) % 12 + 12) % 12;
      pitch = 15;
    }
    var s = samples[sIndex];
    if (!s) return;
    this.dmc = { levels: decodeSample(s), pos: 0, rate: CPU_CLOCK / DMC_PERIODS[clamp(pitch, 0, 15)], loop: loop };
  };


  Voice.prototype.startFm = function (inst) {
    var p = fmParams(inst || {});
    this.fm = {
      p: p, keyOff: false,
      modEnv: 0, carEnv: 0, modStage: 0, carStage: 0,
      modPhase: this.fm ? this.fm.modPhase : 0, carPhase: this.fm ? this.fm.carPhase : 0,
      fb1: 0, fb2: 0, lfo: 0
    };
  };

  function fmEnvStep(env, stage, op, keyOff, dt) {
    if (keyOff && stage < 3) stage = 3;
    var sl = Math.pow(10, -3 * op.sl / 20);
    if (stage === 0) {
      var at = fmAttackTime(op.ar);
      env = at === Infinity ? env : env + dt / at;
      if (env >= 1) { env = 1; stage = 1; }
    } else if (stage === 1) {
      var dtm = fmDecayTime(op.dr);
      env = dtm === Infinity ? env : env * Math.exp(-dt * 6.9 / dtm);
      if (env <= sl) { env = sl; stage = 2; }
    } else if (stage === 2) {
      if (!op.sustained) {
        var rt = fmDecayTime(op.rr);
        env = rt === Infinity ? env : env * Math.exp(-dt * 6.9 / rt);
      }
    } else if (stage === 3) {
      var r = fmDecayTime(op.sustained ? op.rr : Math.max(op.rr, 7));
      env = r === Infinity ? env : env * Math.exp(-dt * 6.9 / r);
      if (env < 0.0005) { env = 0; stage = 4; }
    }
    return [env, stage];
  }

  Voice.prototype.advanceFrame = function () {
    if (!this.active) return;
    if (this.released) this.releaseTick++;
    else this.tick++;
    this.arpTick++;
    if (this.vibSpeed > 0) this.vibPhase += this.vibSpeed;

    var inst = this.instrument;
    if (inst && inst.pitchRelative) {
      var tt = this.released ? this.releaseTick : this.tick;
      this.pitchAcc += envelopeValue(inst.pitch, tt, this.released, 0);
    }

    if (this.slide) {
      this.slide.pos++;
      if (this.slide.pos >= this.slide.frames) { this.note = this.slide.to; this.slide = null; }
    }
    if (this.volSlide) {
      this.volSlide.pos++;
      if (this.volSlide.pos >= this.volSlide.frames) {
        this.volumeScale = this.volSlide.to;
        this.volSlide = null;
      }
    }

    if (!inst) return;
    if (this.K) {
      if (this.K.frame) this.K.frame(this);
      return;
    }
    if (this.kind === "dpcm") {
      if (!this.dmc) this.active = false;
      return;
    }
    if (this.kind === "fm") {
      if (this.fm && this.fm.carStage === 4) this.active = false;
      return;
    }
    var t = this.released ? this.releaseTick : this.tick;

    var vol = envelopeValue(inst.volume, t, this.released, MAX_VOLUME);
    if (vol <= 0 && (inst.volume.loop < 0 || this.released)) {
      var i = envelopeIndex(inst.volume, t, this.released);
      if (i >= inst.volume.values.length - 1) this.active = false;
    }
  };

  Voice.prototype.currentPitch = function (frameFraction) {
    var inst = this.instrument;
    var t = this.released ? this.releaseTick : this.tick;
    var base = this.note;
    if (this.slide) {
      var k = (this.slide.pos + frameFraction) / this.slide.frames;
      base = this.slide.from + (this.slide.to - this.slide.from) * Math.min(1, k);
    }
    var semis = base + envelopeValue(inst.arpeggio, t, this.released, 0);
    if (this.arp) semis += envelopeValue(this.arp, this.arpTick, false, 0);
    var fine;
    if (inst.pitchRelative) fine = this.pitchAcc / 64;
    else fine = envelopeValue(inst.pitch, t, this.released, 0) / 64;
    fine += this.fine;
    if (inst.vibratoDepth > 0 && inst.vibratoSpeed > 0) {
      var phase = (t + frameFraction) * inst.vibratoSpeed * 0.06;
      fine += Math.sin(phase * Math.PI * 2) * (inst.vibratoDepth / 64);
    }
    if (this.vibDepth > 0 && this.vibSpeed > 0) {
      fine += Math.sin((this.vibPhase + frameFraction * this.vibSpeed) * 0.06 * Math.PI * 2) * (this.vibDepth / 24);
    }
    return semis + fine;
  };

  var NES_SQ = [], NES_NOISE = [];
  (function () {
    for (var v = 0; v <= 15; v++) {
      NES_SQ.push(v === 0 ? 0 : (1 / (8128 / v + 100)) / (1 / (8128 / 15 + 100)));
      NES_NOISE.push(v === 0 ? 0 : (1 / (12241 / v + 100)) / (1 / (12241 / 15 + 100)));
    }
  })();
  function nesCurve(table, amp) {
    var x = amp * 15;
    if (x <= 0) return 0;
    if (x >= 15) return amp;
    var i = Math.floor(x), f = x - i;
    return table[i] + (table[i + 1] - table[i]) * f;
  }

  Voice.prototype.currentVolume = function () {
    var inst = this.instrument;
    var t = this.released ? this.releaseTick : this.tick;
    var scale = this.volumeScale;
    if (this.volSlide) {
      var k = this.volSlide.pos / this.volSlide.frames;
      scale = this.volSlide.from + (this.volSlide.to - this.volSlide.from) * Math.min(1, k);
    }
    return envelopeValue(inst.volume, t, this.released, MAX_VOLUME) / MAX_VOLUME * scale;
  };

  Voice.prototype.sample = function (sampleRate, frameFraction) {
    if (!this.active || !this.instrument) return 0;
    var inst = this.instrument;
    var kind = this.kind;
    var t = this.released ? this.releaseTick : this.tick;

    if (kind === "dpcm") return this.dpcmSample(sampleRate);
    if (this.K) return this.K.sample ? this.K.sample(this, sampleRate, frameFraction) : 0;

    var amp = this.currentVolume();
    if (amp <= 0 && kind !== "triangle") return 0;

    if (kind === "noise") {
      var arp = envelopeValue(inst.arpeggio, t, this.released, 0);
      if (this.arp) arp += envelopeValue(this.arp, this.arpTick, false, 0);
      var idx;
      if (inst.noiseTracksNote) idx = 15 - ((((this.note - 11 + Math.round(arp)) % 16) + 16) % 16);
      else idx = clamp(inst.noisePeriod - Math.round(arp / 2), 0, 15);
      var mode = inst.noiseMode;
      var dutyEnv = inst.duty && inst.duty.values.length ? envelopeValue(inst.duty, t, this.released, -1) : -1;
      if (this.dutyOverride >= 0) mode = this.dutyOverride & 1;
      else if (inst.noiseTracksNote && dutyEnv >= 0) mode = dutyEnv & 1;
      return this.noiseSample(NOISE_PERIODS[idx], mode, sampleRate) * (this.channel === "noise" ? nesCurve(NES_NOISE, amp) : amp);
    }

    var freq = noteFrequency(this.currentPitch(frameFraction));
    if (!isFinite(freq) || freq <= 0 || freq > sampleRate / 2) return 0;
    var dt = freq / sampleRate;

    switch (kind) {
      case "triangle":
        if (envelopeValue(inst.volume, t, this.released, MAX_VOLUME) <= 0 || this.volumeScale <= 0) return 0;
        this.phase += dt;
        if (this.phase >= 1) this.phase -= Math.floor(this.phase);
        var step = Math.floor(this.phase * 32);
        var v = step < 16 ? step : 31 - step;
        return ((v - 7.5) / 7.5) * this.volumeScale;
      case "pulse":
        return this.pulseSample(DUTY_CYCLES[clamp(Math.round(this.dutyIndex(t, 2)), 0, 3)], dt) * (this.channel === "pulse1" || this.channel === "pulse2" ? nesCurve(NES_SQ, amp) : amp);
      case "vrc6pulse":
        return this.pulseSample((clamp(Math.round(this.dutyIndex(t, 7)), 0, 7) + 1) / 16, dt) * amp;
      case "saw":
        this.phase += dt;
        if (this.phase >= 1) this.phase -= Math.floor(this.phase);
        var st = Math.floor(this.phase * 7);
        return ((st / 6) * 2 - 1) * amp;
      case "s5b":
        var lvl = Math.round(amp * MAX_VOLUME);
        var a5 = lvl <= 0 ? 0 : Math.pow(2, (lvl - 15) / 2);
        if (inst.mixer && inst.mixer.values && inst.mixer.values.length) {
          var mix = envelopeValue(inst.mixer, t, this.released, 2);
          var toneBit = 1, noiseBit = 1;
          if (!(mix & 1)) {
            this.phase += dt;
            if (this.phase >= 1) this.phase -= Math.floor(this.phase);
            toneBit = this.phase < 0.5 ? 1 : 0;
          }
          if (!(mix & 2)) {
            var nf = inst.noiseFreq && inst.noiseFreq.values && inst.noiseFreq.values.length ? envelopeValue(inst.noiseFreq, t, this.released, 0) : 0;
            var np = Math.max(1, nf & 31);
            this.aycount = (this.aycount || 0) + (1789773 / 16 / np) / sampleRate;
            var st2 = Math.min(64, Math.floor(this.aycount));
            this.aycount -= Math.floor(this.aycount);
            if (!this.ayreg) this.ayreg = 1;
            for (var q = 0; q < st2; q++) {
              var fb2 = (this.ayreg ^ (this.ayreg >> 3)) & 1;
              this.ayreg = (this.ayreg >> 1) | (fb2 << 16);
            }
            noiseBit = this.ayreg & 1;
          }
          return ((toneBit & noiseBit) ? 1 : -1) * a5;
        }
        var sq = this.pulseSample(0.5, dt);
        if (inst.s5bNoise) {
          var nz = this.noiseSample(NOISE_PERIODS[clamp(inst.s5bNoisePeriod, 0, 15)], 0, sampleRate);
          sq = (sq + nz) * 0.6;
        }
        return sq * a5;
      case "fds":
        return this.fdsSample(freq, sampleRate) * amp;
      case "n163":
        return this.waveSample(inst.wave, inst.n163WaveSize || (inst.wave ? inst.wave.values.length : 16), 15, dt, t) * amp;
      case "fm":
        var v7 = Math.round(amp * MAX_VOLUME);
        var fo = this.fmSample(freq, sampleRate);
        return v7 <= 0 ? 0 : fo * Math.pow(10, -(15 - v7) * 3 / 20);
    }
    return 0;
  };

  Voice.prototype.dutyIndex = function (t, fallback) {
    if (this.dutyOverride >= 0) return this.dutyOverride;
    return envelopeValue(this.instrument.duty, t, this.released, fallback);
  };

  Voice.prototype.pulseSample = function (duty, dt) {
    this.phase += dt;
    if (this.phase >= 1) this.phase -= Math.floor(this.phase);
    var p = this.phase;
    var v = p < duty ? 1 : -1;
    v += polyBlep(p, dt);
    var q = p - duty;
    if (q < 0) q += 1;
    v -= polyBlep(q, dt);
    return v;
  };

  Voice.prototype.noiseSample = function (period, mode, sampleRate) {
    var rate = CPU_CLOCK / Math.max(1, period);
    this.counter += rate / sampleRate;
    var steps = Math.floor(this.counter);
    if (steps > 64) steps = 64;
    this.counter -= Math.floor(this.counter);
    for (var i = 0; i < steps; i++) {
      var bit = mode ? ((this.reg >> 6) & 1) : ((this.reg >> 1) & 1);
      var feedback = (this.reg & 1) ^ bit;
      this.reg = (this.reg >> 1) | (feedback << 14);
    }
    return (this.reg & 1) ? 1 : -1;
  };

  Voice.prototype.waveSample = function (env, size, max, dt, t) {
    this.phase += dt;
    if (this.phase >= 1) this.phase -= Math.floor(this.phase);
    var vals = env && env.values && env.values.length ? env.values : null;
    if (!vals) return Math.sin(this.phase * Math.PI * 2);
    var n = Math.min(size, vals.length);
    var i = Math.floor(this.phase * n);
    return (vals[i] / max) * 2 - 1;
  };

  Voice.prototype.fdsSample = function (freq, sampleRate) {
    var inst = this.instrument;
    var speed = this.modSpeedOverride >= 0 ? this.modSpeedOverride : (inst.fdsModSpeed || 0);
    var depth = this.modDepthOverride >= 0 ? this.modDepthOverride : (inst.fdsModDepth || 0);
    var mod = inst.mod && inst.mod.values && inst.mod.values.length ? inst.mod.values : null;
    var delayed = this.tick < (inst.fdsModDelay || 0);
    if (mod && speed > 0 && depth > 0 && !delayed) {
      this.modPos += speed * (CPU_CLOCK / 65536) / sampleRate * 2;
      while (this.modPos >= 1) {
        this.modPos -= 1;
        this.modStep = ((this.modStep || 0) + 1) % mod.length;
        var m = mod[this.modStep];
        if (m === 4) this.modCounter = 0; else this.modCounter = clamp(this.modCounter + m, -64, 63);
      }
      freq = freq * (1 + (this.modCounter * depth) / (64 * 24));
    }
    var dt = freq / sampleRate;
    return this.waveSample(inst.wave, 64, 63, dt, 0);
  };

  Voice.prototype.dpcmSample = function (sampleRate) {
    var d = this.dmc;
    if (!d) return 0;
    var i = Math.floor(d.pos);
    if (i >= d.levels.length) {
      if (d.loop && d.levels.length) { d.pos = 0; i = 0; } else { this.dmc = null; this.active = false; return 0; }
    }
    var v = (d.levels[i] - 64) / 64;
    d.pos += d.rate / sampleRate;
    return v * this.volumeScale;
  };

  Voice.prototype.fmSample = function (freq, sampleRate) {
    var f = this.fm;
    if (!f) { this.startFm(this.instrument); f = this.fm; }
    var p = f.p, dt = 1 / sampleRate;
    var m = fmEnvStep(f.modEnv, f.modStage, p.mod, f.keyOff, dt);
    f.modEnv = m[0]; f.modStage = m[1];
    var c = fmEnvStep(f.carEnv, f.carStage, p.car, f.keyOff, dt);
    f.carEnv = c[0]; f.carStage = c[1];
    f.lfo += dt;
    var vib = 1 + 0.004 * Math.sin(f.lfo * 6.4 * 6.2832);
    var am = 1 - 0.1 * (0.5 + 0.5 * Math.sin(f.lfo * 3.7 * 6.2832));
    f.modPhase += freq * p.mod.mult * (p.mod.vib ? vib : 1) * dt;
    f.carPhase += freq * p.car.mult * (p.car.vib ? vib : 1) * dt;
    if (f.modPhase > 1e6) f.modPhase -= Math.floor(f.modPhase);
    if (f.carPhase > 1e6) f.carPhase -= Math.floor(f.carPhase);
    var fb = p.feedback ? (f.fb1 + f.fb2) * 0.5 * Math.PI * Math.pow(2, p.feedback - 1) / 8 : 0;
    var mo = Math.sin(f.modPhase * 6.2832 + fb);
    if (p.modRect && mo < 0) mo = 0;
    mo *= f.modEnv * p.modLevel * (p.mod.am ? am : 1);
    f.fb2 = f.fb1; f.fb1 = mo;
    var co = Math.sin(f.carPhase * 6.2832 + mo * 4 * Math.PI);
    if (p.carRect && co < 0) co = 0;
    return co * f.carEnv * (p.car.am ? am : 1);
  };


  function makeSfx(opts) {
    opts = opts || {};
    var sfx = {
      name: opts.name || "sfx",
      channel: opts.channel || "pulse1",
      note: opts.note === undefined ? 60 : opts.note,
      frames: opts.frames === undefined ? 20 : opts.frames,
      release: opts.release === undefined ? -1 : opts.release,
      instrument: opts.instrument || makeInstrument("sfx")
    };
    if (opts.layers) sfx.layers = opts.layers;
    if (opts.slide) sfx.slide = opts.slide;
    if (opts.samples) sfx.samples = opts.samples;
    return sfx;
  }

  function makeLayer(opts) {
    opts = opts || {};
    return {
      channel: opts.channel || "noise",
      note: opts.note === undefined ? 60 : opts.note,
      start: opts.start || 0,
      frames: opts.frames === undefined ? 20 : opts.frames,
      release: opts.release === undefined ? -1 : opts.release,
      slide: opts.slide || 0,
      volume: opts.volume === undefined ? 15 : opts.volume,
      mute: !!opts.mute,
      instrument: opts.instrument || makeInstrument("layer")
    };
  }

  function sfxLayers(sfx) {
    var list = [{
      channel: sfx.channel, note: sfx.note, start: 0, frames: sfx.frames,
      release: sfx.release, slide: sfx.slide || 0, volume: 15, mute: !!sfx.mute, instrument: sfx.instrument, pan: sfx.pan
    }];
    (sfx.layers || []).forEach(function (l) { list.push(l); });
    return list;
  }

  function sfxLength(sfx) {
    var n = 0;
    sfxLayers(sfx).forEach(function (l) { if (!l.mute) n = Math.max(n, (l.start || 0) + Math.max(1, l.frames)); });
    return Math.max(1, n);
  }

  function renderSfx(sfx, sampleRate, opts) {
    sampleRate = sampleRate || 44100;
    opts = opts || {};
    var layers = sfxLayers(sfx).filter(function (l) { return !l.mute; });
    var frames = sfxLength(sfx);
    var samplesPerFrame = sampleRate / FRAME_RATE;
    var tailFrames = 30;
    var total = Math.ceil((frames + tailFrames) * samplesPerFrame);
    var slots = layers.map(function (l) {
      var v = new Voice(l.channel);
      v.samples = sfx.samples || null;
      if (!v.samples && v.kind === "dpcm") v.samples = kitSamples();
      v.pcm = sfx.pcm || null;
      return { ch: l.channel, voice: v };
    });
    var voices = slots.map(function (x) { return x.voice; });
    var stereo = opts.stereo !== undefined ? !!opts.stereo : slots.some(function (x) { return isStereoChannel(x.ch); });
    var mix = new Mix(slots, sampleRate, { master: layers.length > 1 ? 0.8 : 1, stereo: stereo, sfx: sfx, song: opts.song || null });
    var out = new Float32Array(total);
    var outR = stereo ? new Float32Array(total) : null;

    var s = 0, lastActive = 0;
    for (var f = 0; f < frames + tailFrames; f++) {
      for (var k = 0; k < layers.length; k++) {
        var l = layers[k], v = voices[k];
        var lf = f - (l.start || 0);
        if (lf === 0) {
          if (l.pan !== undefined && l.pan !== null) v.setPan(l.pan);
          v.noteOn(l.note, l.instrument, (l.volume === undefined ? 15 : l.volume) / 15);
          if (l.slide) v.slide = { from: l.note, to: l.note + l.slide, frames: Math.max(1, l.frames), pos: 0 };
        }
        if (l.release >= 0 && lf === l.release) v.noteOff();
        if (lf === l.frames && (l.release < 0 || l.release >= l.frames)) {
          v.noteOff();
        }
      }
      var n = Math.round((f + 1) * samplesPerFrame) - Math.round(f * samplesPerFrame);
      var m = Math.min(n, total - s);
      if (m > 0) s += mix.render(m, n, out, outR, s, null, null);
      var any = mix.anyActive();
      mix.advance();
      if (any || f < frames) lastActive = s;
      if (!any && f >= frames) break;
    }
    if (outR) out.right = outR;
    return trimAndFade(out, Math.max(lastActive, 1), sampleRate, opts.normalize !== false);
  }

  function isStereoChannel(ch) {
    var info = CHANNEL_INFO[ch];
    var def = info && EXPANSIONS[info.chip];
    return !!(def && def.stereo);
  }

  function songIsStereo(song) {
    if (song.stereo === true) return true;
    if (song.stereo === false) return false;
    var chans = channelsFor(song);
    for (var i = 0; i < chans.length; i++) if (isStereoChannel(chans[i])) return true;
    var mix = song.mix || {};
    for (var k in mix) if (mix[k] && mix[k].pan) return true;
    for (var ch in song.patterns) {
      var list = song.patterns[ch];
      for (var p = 0; p < list.length; p++) {
        var pat = list[p];
        if (!pat) continue;
        for (var r = 0; r < pat.length; r++) if (pat[r] && pat[r].pan) return true;
      }
    }
    return false;
  }


  function Mix(slots, rate, opts) {
    opts = opts || {};
    this.rate = rate;
    this.stereo = !!opts.stereo;
    this.master = opts.master === undefined ? MASTER_GAIN : opts.master;
    this.voices = [];
    this.gains = [];
    this.mixL = [];
    this.mixR = [];
    this.local = [];
    this.buses = [];
    var busByName = {};
    var mixCfg = opts.mix || {};
    for (var i = 0; i < slots.length; i++) {
      var v = slots[i].voice, ch = slots[i].ch;
      var m = mixCfg[ch] || null;
      var vol = m && m.volume !== undefined && m.volume !== null ? m.volume : 1;
      var info = CHANNEL_INFO[ch];
      var g = info && info.gain !== undefined ? info.gain : CHANNEL_GAIN[v.kind];
      if (g === undefined) g = 0.5;
      if (v.kind === "n163") g /= clamp((opts.song && opts.song.n163Channels) || 1, 1, 8);
      this.voices.push(v);
      this.gains.push(vol === 1 ? g : g * vol);
      var p = m && m.pan ? clamp(m.pan, -64, 64) : 0;
      this.mixL.push(panLeft(p));
      this.mixR.push(panRight(p));
      var K = v.K;
      if (K && K.bus && BUS_TYPES[K.bus]) {
        var b = busByName[K.bus];
        if (!b) {
          b = busByName[K.bus] = new BUS_TYPES[K.bus](rate, opts);
          this.buses.push(b);
        }
        b.add(v, i);
        v.bus = b;
      } else {
        this.local.push(i);
      }
    }
    this.filter = new OutputFilter(rate);
    this.filterR = this.stereo ? new OutputFilter(rate) : null;
  }

  Mix.prototype.render = function (count, n, out, outR, at, peaks, mute) {
    var voices = this.voices, gains = this.gains, local = this.local, rate = this.rate;
    var nl = local.length, buses = this.buses, nb = buses.length;
    var stereo = this.stereo, master = this.master, filter = this.filter;
    for (var b = 0; b < nb; b++) buses[b].beginFrame(this, n, peaks, mute);
    for (var i = 0; i < count; i++) {
      var acc = 0, accR = 0;
      for (var j = 0; j < nl; j++) {
        var k = local[j], v = voices[k];
        if (!v.active) continue;
        var s = v.sample(rate, i / n) * gains[k];
        if (peaks) { var a = s < 0 ? -s : s; if (a > peaks[k]) peaks[k] = a; }
        if (mute && mute[k]) continue;
        if (stereo) {
          acc += s * v.panL * this.mixL[k];
          accR += s * v.panR * this.mixR[k];
        } else {
          acc += s;
        }
      }
      var l = filter.process(acc * master);
      var r = stereo ? this.filterR.process(accR * master) : l;
      for (b = 0; b < nb; b++) {
        var o = buses[b].next(i / n);
        l += o[0] * master;
        r += o[1] * master;
      }
      out[at + i] = l;
      if (outR) outR[at + i] = r;
    }
    return count;
  };

  Mix.prototype.anyActive = function () {
    for (var k = 0; k < this.voices.length; k++) if (this.voices[k].active) return true;
    return false;
  };

  Mix.prototype.advance = function () {
    for (var k = 0; k < this.voices.length; k++) this.voices[k].advanceFrame();
    for (var b = 0; b < this.buses.length; b++) if (this.buses[b].endFrame) this.buses[b].endFrame();
  };

  Mix.prototype.tail = function (count, fadeLen, spf, out, outR, at, mute) {
    var voices = this.voices, gains = this.gains, local = this.local, rate = this.rate;
    var stereo = this.stereo, master = this.master;
    for (var tI = 0; tI < count; tI++) {
      var acc = 0, accR = 0;
      for (var j = 0; j < local.length; j++) {
        var k = local[j], v = voices[k];
        if (mute && mute[k]) continue;
        var s = v.sample(rate, 0) * gains[k];
        if (stereo) { acc += s * v.panL * this.mixL[k]; accR += s * v.panR * this.mixR[k]; } else acc += s;
      }
      var fade = 1 - tI / fadeLen;
      var l = this.filter.process(acc * master) * fade;
      var r = stereo ? this.filterR.process(accR * master) * fade : l;
      for (var b = 0; b < this.buses.length; b++) {
        if (tI % spf === 0) this.buses[b].beginFrame(this, spf, null, mute);
        var o = this.buses[b].next(0);
        l += o[0] * master * fade;
        r += o[1] * master * fade;
      }
      out[at + tI] = l;
      if (outR) outR[at + tI] = r;
      if (tI % spf === 0) this.advance();
    }
    return count;
  };


  function makeSong(opts) {
    opts = opts || {};
    var rows = opts.patternRows || 32;
    var song = {
      name: opts.name || "song",
      patternRows: rows,
      framesPerRow: opts.framesPerRow || 6,
      rowsPerBeat: opts.rowsPerBeat || 4,
      beatsPerBar: opts.beatsPerBar || 4,
      groove: opts.groove || null,
      loop: opts.loop === undefined ? true : opts.loop,
      loopPoint: opts.loopPoint || 0,
      expansions: opts.expansions || [],
      n163Channels: opts.n163Channels || 4,
      instruments: opts.instruments || [],
      arpeggios: opts.arpeggios || presetArpeggios(),
      samples: opts.samples || null,
      patterns: opts.patterns || emptyPatterns(rows),
      order: opts.order || [{ pulse1: 0, pulse2: 0, triangle: 0, noise: 0, dpcm: 0 }]
    };
    return song;
  }

  function presetArpeggios() {
    return [
      { name: "Major", color: "#FFB050", env: makeEnvelope([0, 4, 7], 0) },
      { name: "Minor", color: "#5AA0FF", env: makeEnvelope([0, 3, 7], 0) },
      { name: "Octave", color: "#78DC8C", env: makeEnvelope([0, 12], 0) },
      { name: "Power", color: "#FF8080", env: makeEnvelope([0, 7, 12], 0) },
      { name: "Sus4", color: "#C084FC", env: makeEnvelope([0, 5, 7], 0) },
      { name: "Dim", color: "#F9A8D4", env: makeEnvelope([0, 3, 6], 0) },
      { name: "Maj7", color: "#FDE68A", env: makeEnvelope([0, 4, 7, 11], 0) },
      { name: "Min7", color: "#93C5FD", env: makeEnvelope([0, 3, 7, 10], 0) }
    ];
  }

  function emptyPattern(rows) {
    var p = new Array(rows);
    for (var i = 0; i < rows; i++) p[i] = null;
    return p;
  }

  function emptyPatterns(rows) {
    var out = {};
    for (var i = 0; i < BASE_CHANNELS.length; i++) out[BASE_CHANNELS[i].id] = [emptyPattern(rows)];
    return out;
  }

  function normalizeSong(song) {
    if (!song.rowsPerBeat) song.rowsPerBeat = 4;
    if (!song.beatsPerBar) song.beatsPerBar = 4;
    if (!song.expansions) song.expansions = [];
    if (!song.n163Channels) song.n163Channels = 4;
    if (song.loopPoint === undefined) song.loopPoint = 0;
    if (!song.arpeggios) song.arpeggios = presetArpeggios();
    if (!song.patterns) song.patterns = {};
    if (!song.order || !song.order.length) song.order = [{}];
    var chans = channelsFor(song);
    chans.forEach(function (ch) {
      if (!song.patterns[ch] || !song.patterns[ch].length) song.patterns[ch] = [emptyPattern(song.patternRows)];
      song.order.forEach(function (o) { if (o[ch] === undefined || o[ch] === null) o[ch] = 0; });
      song.patterns[ch].forEach(function (p, i) {
        if (!p) song.patterns[ch][i] = p = emptyPattern(song.patternRows);
        while (p.length < song.patternRows) p.push(null);
      });
    });
    if (song.loopPoint >= song.order.length) song.loopPoint = 0;
    return song;
  }

  var NOTE_OFF = -1;
  var NOTE_CUT = -2;

  function isNote(cell) { return !!cell && cell.note !== null && cell.note !== undefined && cell.note >= 0; }


  function rowFramesAt(song, rowInSong, speed) {
    var g = song.groove;
    if (!speed.override && g && g.length) return Math.max(1, g[rowInSong % g.length] | 0);
    return speed.value;
  }

  function compileSong(song) {
    normalizeSong(song);
    var chans = channelsFor(song);
    var R = song.patternRows;
    var nOrder = song.order.length;
    var totalRows = nOrder * R;
    var rowStart = new Float64Array(totalRows + 1);
    var rowLen = new Uint16Array(totalRows);
    var events = {};
    chans.forEach(function (ch) { events[ch] = []; });

    var speed = { value: song.framesPerRow, override: false };
    var frame = 0;
    for (var r = 0; r < totalRows; r++) {
      var o = Math.floor(r / R), row = r % R;
      var entry = song.order[o];
      for (var c = 0; c < chans.length; c++) {
        var ch = chans[c];
        var pat = (song.patterns[ch] || [])[entry[ch]];
        var cell = pat ? pat[row] : null;
        if (!cell) continue;
        events[ch].push({ row: r, cell: cell });
        if (cell.speed) { speed.value = clamp(cell.speed | 0, 1, 31); speed.override = true; }
      }
      rowStart[r] = frame;
      var len = rowFramesAt(song, r, speed);
      rowLen[r] = len;
      frame += len;
    }
    rowStart[totalRows] = frame;

    chans.forEach(function (ch) {
      var list = events[ch];
      for (var i = 0; i < list.length; i++) {
        list[i].nextRow = i + 1 < list.length ? list[i + 1].row : totalRows;
      }
    });

    var byRow = {};
    chans.forEach(function (ch) {
      events[ch].forEach(function (e) {
        (byRow[e.row] || (byRow[e.row] = [])).push({ ch: ch, e: e });
      });
    });

    return {
      channels: chans, events: events, byRow: byRow,
      rowStart: rowStart, rowLen: rowLen,
      totalRows: totalRows, totalFrames: frame,
      patternRows: R
    };
  }

  function songFrames(song) {
    if (!song.groove && !songHasSpeedEffects(song)) {
      return song.order.length * song.patternRows * song.framesPerRow;
    }
    return compileSong(JSON.parse(JSON.stringify(song))).totalFrames;
  }

  function songHasSpeedEffects(song) {
    for (var ch in song.patterns) {
      var list = song.patterns[ch];
      for (var i = 0; i < list.length; i++) {
        var p = list[i];
        if (!p) continue;
        for (var j = 0; j < p.length; j++) if (p[j] && p[j].speed) return true;
      }
    }
    return false;
  }


  function OutputFilter(rate) {
    this.hpA = Math.exp(-2 * Math.PI * 90 / rate);
    this.lpA = Math.exp(-2 * Math.PI * 14000 / rate);
    this.hpPrevIn = 0;
    this.hpPrevOut = 0;
    this.lp = 0;
  }
  OutputFilter.prototype.process = function (x) {
    var hp = this.hpA * (this.hpPrevOut + x - this.hpPrevIn);
    this.hpPrevIn = x;
    this.hpPrevOut = hp;
    this.lp = hp + this.lpA * (this.lp - hp);
    return this.lp;
  };


  function SongRenderer(song, sampleRate, options) {
    this.song = normalizeSong(JSON.parse(JSON.stringify(song)));
    this.rate = sampleRate || 44100;
    options = options || {};
    this.options = options;
    this.repeats = options.repeats || 1;
    this.loopForever = !!options.loop;
    this.mute = options.mute || {};
    this.recordLevels = !!options.levels;
    this.tl = compileSong(this.song);
    this.channels = this.tl.channels;
    var samples = this.song.samples;
    if (!samples && this.channels.indexOf("dpcm") >= 0) samples = kitSamples();
    this.voices = {};
    var slots = [];
    this.muteSlots = [];
    for (var c = 0; c < this.channels.length; c++) {
      var v = new Voice(this.channels[c]);
      v.samples = samples;
      v.pcm = this.song.pcm || null;
      v.song = this.song;
      this.voices[this.channels[c]] = v;
      slots.push({ ch: this.channels[c], voice: v });
      this.muteSlots.push(!!this.mute[this.channels[c]]);
    }
    this.stereo = options.stereo !== undefined ? !!options.stereo : songIsStereo(this.song);
    this.mix = new Mix(slots, this.rate, { stereo: this.stereo, mix: this.song.mix, song: this.song });
    this.samplesPerFrame = this.rate / FRAME_RATE;

    this.startRow = clamp(options.startRow || 0, 0, Math.max(0, this.tl.totalRows - 1));
    this.row = this.startRow;
    this.rowFrame = 0;
    this.pass = 0;
    this.frame = 0;
    this.pending = [];
    this.done = false;

    var totalFrames = this.tl.totalFrames - this.tl.rowStart[this.startRow] +
      (this.repeats - 1) * this.tl.totalFrames;
    this.totalFrames = totalFrames;
    this.rows = (this.tl.totalRows - this.startRow) + (this.repeats - 1) * this.tl.totalRows;
    this.rowsDone = 0;
  }

  SongRenderer.prototype.progress = function () {
    return this.totalFrames ? Math.min(1, this.frame / this.totalFrames) : 1;
  };

  SongRenderer.prototype.applyCell = function (ch, e) {
    var v = this.voices[ch], cell = e.cell, song = this.song, tl = this.tl;
    if (cell.pan !== undefined && cell.pan !== null) v.setPan(cell.pan);
    if (v.K && v.K.cell) v.K.cell(v, cell);
    if (cell.fine !== undefined && cell.fine !== null) v.fine = clamp(cell.fine, -128, 127) / 64;
    if (cell.vibSpeed !== undefined && cell.vibSpeed !== null) v.vibSpeed = clamp(cell.vibSpeed, 0, 12);
    if (cell.vibDepth !== undefined && cell.vibDepth !== null) v.vibDepth = clamp(cell.vibDepth, 0, 15);
    if (cell.duty !== undefined && cell.duty !== null) v.dutyOverride = cell.duty < 0 ? -1 : cell.duty;
    if (cell.modDepth !== undefined && cell.modDepth !== null) v.modDepthOverride = cell.modDepth;
    if (cell.modSpeed !== undefined && cell.modSpeed !== null) v.modSpeedOverride = cell.modSpeed;

    var note = cell.note;
    if (note === NOTE_OFF) { v.noteOff(); return; }
    if (note === NOTE_CUT) { v.cut(); return; }

    var hasVol = cell.volume !== undefined && cell.volume !== null;
    if (note === null || note === undefined) {
      if (hasVol) v.volumeScale = clamp(cell.volume, 0, 15) / 15;
      this.applySlides(v, e, cell);
      return;
    }
    var inst = song.instruments[cell.instrument] || song.instruments[0];
    if (!inst) return;
    var volScale = hasVol ? clamp(cell.volume, 0, 15) / 15 : (cell.legato ? undefined : 1);
    v.noteOn(note, inst, volScale, !!cell.legato);
    v.arp = (cell.arp !== undefined && cell.arp !== null && song.arpeggios && song.arpeggios[cell.arp])
      ? song.arpeggios[cell.arp].env : null;
    v.slide = null;
    this.applySlides(v, e, cell);
  };

  SongRenderer.prototype.applySlides = function (v, e, cell) {
    var tl = this.tl;
    var frames = Math.max(1, tl.rowStart[e.nextRow] - tl.rowStart[e.row]);
    if (cell.slide !== undefined && cell.slide !== null && isNote(cell)) {
      v.slide = { from: cell.note, to: cell.slide, frames: frames, pos: 0 };
    }
    if (cell.volSlide !== undefined && cell.volSlide !== null) {
      v.volSlide = { from: v.volumeScale, to: clamp(cell.volSlide, 0, 15) / 15, frames: frames, pos: 0 };
    } else if (isNote(cell)) {
      v.volSlide = null;
    }
  };

  SongRenderer.prototype.startRowEvents = function () {
    var list = this.tl.byRow[this.row];
    if (!list) return;
    for (var i = 0; i < list.length; i++) {
      var ch = list[i].ch, e = list[i].e, cell = e.cell;
      if (cell.delay && cell.delay > 0) {
        this.pending.push({ at: this.frame + cell.delay, ch: ch, e: e, kind: "cell" });
      } else {
        this.applyCell(ch, e);
      }
      if (cell.cut && cell.cut > 0) this.pending.push({ at: this.frame + cell.cut + (cell.delay || 0), ch: ch, kind: "cut" });
    }
  };

  SongRenderer.prototype.runPending = function () {
    if (!this.pending.length) return;
    var keep = [];
    for (var i = 0; i < this.pending.length; i++) {
      var p = this.pending[i];
      if (p.at <= this.frame) {
        if (p.kind === "cut") this.voices[p.ch].cut();
        else this.applyCell(p.ch, p.e);
      } else keep.push(p);
    }
    this.pending = keep;
  };

  SongRenderer.prototype.renderFrames = function (maxFrames, out, at, levels, outR) {
    var tl = this.tl, spf = this.samplesPerFrame, mix = this.mix;
    var nCh = this.channels.length;
    var written = 0;
    var peaks = levels ? new Float32Array(nCh) : null;

    for (var fr = 0; fr < maxFrames && !this.done; fr++) {
      if (this.rowFrame === 0) this.startRowEvents();
      this.runPending();

      var n = Math.round((this.frame + 1) * spf) - Math.round(this.frame * spf);
      if (peaks) for (var z = 0; z < nCh; z++) peaks[z] = 0;
      written += mix.render(n, n, out, outR || null, at + written, peaks, this.muteSlots);
      if (levels) levels.push(Array.prototype.slice.call(peaks));
      mix.advance();

      this.frame++;
      this.rowFrame++;
      if (this.rowFrame >= tl.rowLen[this.row]) {
        this.rowFrame = 0;
        this.row++;
        this.rowsDone++;
        if (this.row >= tl.totalRows) {
          this.pass++;
          if (this.loopForever) {
            this.row = clamp(this.song.loopPoint || 0, 0, this.song.order.length - 1) * tl.patternRows;
          } else if (this.pass < this.repeats) {
            this.row = 0;
          } else {
            this.done = true;
          }
        }
      }
    }
    return written;
  };

  SongRenderer.prototype.position = function () {
    return { row: this.row, order: Math.floor(this.row / this.tl.patternRows), frame: this.frame };
  };

  SongRenderer.prototype.chunk = function (frames, withLevels) {
    var maxSamples = Math.ceil((frames + 1) * this.samplesPerFrame) + 2;
    var buf = new Float32Array(maxSamples);
    var bufR = this.stereo ? new Float32Array(maxSamples) : null;
    var rows = [];
    var levels = withLevels ? [] : null;
    var startFrame = this.frame;
    var written = 0;
    for (var f = 0; f < frames && !this.done; f++) {
      rows.push(this.row);
      written += this.renderFrames(1, buf, written, levels, bufR);
    }
    return {
      samples: buf.subarray(0, written), right: bufR ? bufR.subarray(0, written) : null,
      rows: rows, levels: levels, startFrame: startFrame, done: this.done
    };
  };

  SongRenderer.prototype.step = function (maxRows) {
    if (!this.out) {
      this.total = Math.ceil(this.totalFrames * this.samplesPerFrame) + Math.ceil(this.rate * 0.3);
      this.out = new Float32Array(this.total);
      this.outR = this.stereo ? new Float32Array(this.total) : null;
      this.s = 0;
    }
    var target = this.rowsDone + (maxRows || this.rows);
    while (!this.done && this.rowsDone < target) {
      this.s += this.renderFrames(1, this.out, this.s, null, this.outR);
    }
    if (this.done && !this.result) this.finish();
    return !!this.result;
  };

  SongRenderer.prototype.finish = function () {
    var tail = Math.ceil(this.rate * 0.2);
    var spf = Math.round(this.samplesPerFrame);
    this.s += this.mix.tail(Math.max(0, Math.min(tail, this.total - this.s)), tail, spf, this.out, this.outR, this.s, this.muteSlots);
    if (this.outR) this.out.right = this.outR;
    this.result = trimAndFade(this.out, this.s, this.rate, true);
    this.done = true;
  };

  function renderSong(song, sampleRate, options) {
    var r = new SongRenderer(song, sampleRate, options);
    r.step();
    return r.result;
  }

  function renderSongAsync(song, sampleRate, onProgress, done, options) {
    var r = new SongRenderer(song, sampleRate, options);
    var cancelled = false;
    var slice = 4;
    var tick = function () {
      if (cancelled) return;
      var t0 = Date.now();
      while (!r.result && Date.now() - t0 < 30) r.step(slice);
      if (onProgress) onProgress(r.progress());
      if (r.result) { if (done) done(r.result); return; }
      setTimeout(tick, 0);
    };
    setTimeout(tick, 0);
    return { cancel: function () { cancelled = true; } };
  }

  function trimAndFade(buf, used, sampleRate, normalize) {
    var len = Math.max(1, Math.min(used, buf.length));
    var out = buf.subarray(0, len);
    var right = buf.right ? buf.right.subarray(0, len) : null;
    var fade = Math.min(Math.round(sampleRate * 0.004), Math.floor(len / 2));
    for (var i = 0; i < fade; i++) {
      out[i] *= i / fade;
      out[len - 1 - i] *= i / fade;
      if (right) { right[i] *= i / fade; right[len - 1 - i] *= i / fade; }
    }
    if (right) out.right = right;
    if (normalize === false) return out;
    var peak = 0;
    for (var j = 0; j < len; j++) {
      var a = out[j] < 0 ? -out[j] : out[j];
      if (a > peak) peak = a;
      if (right) { a = right[j] < 0 ? -right[j] : right[j]; if (a > peak) peak = a; }
    }
    if (peak > 0.95) {
      var g = 0.95 / peak;
      for (var k = 0; k < len; k++) { out[k] *= g; if (right) right[k] *= g; }
    }
    return out;
  }

  function monoOf(samples) {
    if (!samples || !samples.right) return samples;
    var r = samples.right, out = new Float32Array(samples.length);
    for (var i = 0; i < out.length; i++) out[i] = (samples[i] + r[i]) * 0.5;
    return out;
  }


  function encodeWav(samples, sampleRate) {
    sampleRate = sampleRate || 44100;
    var right = samples.right || null;
    var chans = right ? 2 : 1;
    var n = samples.length;
    var bytes = n * 2 * chans;
    var buffer = new ArrayBuffer(44 + bytes);
    var view = new DataView(buffer);

    function str(off, s) {
      for (var i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
    }

    str(0, "RIFF");
    view.setUint32(4, 36 + bytes, true);
    str(8, "WAVE");
    str(12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, chans, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2 * chans, true);
    view.setUint16(32, 2 * chans, true);
    view.setUint16(34, 16, true);
    str(36, "data");
    view.setUint32(40, bytes, true);

    var off = 44;
    for (var i = 0; i < n; i++) {
      for (var c = 0; c < chans; c++, off += 2) {
        var v = c === 0 ? samples[i] : right[i];
        if (v > 1) v = 1; else if (v < -1) v = -1;
        view.setInt16(off, v < 0 ? v * 0x8000 : v * 0x7FFF, true);
      }
    }
    return buffer;
  }

  function wavDataUrl(samples, sampleRate) {
    var bytes = new Uint8Array(encodeWav(samples, sampleRate));
    var bin = "";
    var chunk = 0x8000;
    for (var i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return "data:audio/wav;base64," + btoa(bin);
  }


  function presetInstruments() {
    return [
      makeInstrument("lead", {
        color: "#78DC8C",
        volume: [15, 14, 13, 12, 12, 11, 11, 10, 10, 9, 9, 8],
        volumeLoop: 11,
        duty: [2]
      }),
      makeInstrument("pluck", {
        color: "#FFB050",
        volume: [15, 15, 12, 9, 7, 5, 4, 3, 2, 1, 0],
        duty: [0, 0, 1, 1, 2]
      }),
      makeInstrument("bass", {
        color: "#5AA0FF",
        volume: [15],
        duty: [3]
      }),
      makeInstrument("organ", {
        color: "#C084FC",
        volume: [10, 12, 14, 15, 14, 13, 13, 14],
        volumeLoop: 3,
        duty: [1],
        vibratoDepth: 5,
        vibratoSpeed: 6
      }),
      makeInstrument("kick", {
        color: "#FF8080",
        volume: [15, 13, 10, 6, 3, 1, 0],
        arpeggio: [24, 12, 4, 0, -4, -8],
        duty: [3]
      }),
      makeInstrument("snare", {
        color: "#F9A8D4",
        volume: [15, 12, 9, 6, 4, 2, 1, 0],
        noisePeriod: 5,
        noiseMode: 0
      }),
      makeInstrument("hat", {
        color: "#7A8298",
        volume: [10, 5, 2, 0],
        noisePeriod: 1,
        noiseMode: 0
      })
    ];
  }

  function presetForType(type, name) {
    switch (type) {
      case "vrc6": return makeInstrument(name || "vrc6 lead", { type: "vrc6", color: "#FFB050", volume: [15, 14, 13, 12, 11, 11, 10], volumeLoop: 6, duty: [3, 5, 7, 5], dutyLoop: 0, vibratoDepth: 4, vibratoSpeed: 5 });
      case "vrc7": return makeInstrument(name || "fm brass", { type: "vrc7", color: "#F472B6", fmPatch: 12, volume: [15] });
      case "fds": return makeInstrument(name || "fds flute", { type: "fds", color: "#34D399", volume: [10, 13, 15, 15, 14], volumeLoop: 4, wavePreset: "sine", mod: [0, 1, 1, 1, 0, -1, -1, -1, 0, 1, 1, 1, 0, -1, -1, -1, 0, 1, 1, 1, 0, -1, -1, -1, 0, 1, 1, 1, 0, -1, -1, -1], fdsModSpeed: 8, fdsModDepth: 6 });
      case "n163": return makeInstrument(name || "n163 bell", { type: "n163", color: "#60A5FA", n163WaveSize: 32, volume: [15, 13, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0], wave: makeWave("sine", 32, 15).map(function (v, i) { return clamp(Math.round(v * 0.7 + (i % 8 < 4 ? 4 : 0)), 0, 15); }) });
      case "s5b": return makeInstrument(name || "5b square", { type: "s5b", color: "#FBBF24", volume: [15, 14, 13, 12], volumeLoop: 3 });
      case "dpcm": return makeInstrument(name || "dpcm kit", { type: "dpcm", color: "#A78BFA", volume: [15] });
    }
    return makeInstrument(name || "pulse", {});
  }

  function presetSfx() {
    return [
      makeSfx({
        name: "coin", channel: "pulse1", note: 84, frames: 16,
        instrument: makeInstrument("coin", {
          volume: [15, 15, 14, 13, 12, 10, 8, 6, 4, 2, 1, 0],
          arpeggio: [0, 0, 0, 0, 7, 7, 7, 7, 7, 7, 7, 7],
          duty: [2]
        })
      }),
      makeSfx({
        name: "jump", channel: "pulse2", note: 60, frames: 18,
        instrument: makeInstrument("jump", {
          volume: [14, 14, 13, 12, 11, 9, 7, 5, 3, 1, 0],
          arpeggio: [0, 2, 5, 9, 12, 14, 16, 17, 18, 19, 19],
          duty: [1]
        })
      }),
      makeSfx({
        name: "hurt", channel: "pulse1", note: 52, frames: 24,
        instrument: makeInstrument("hurt", {
          volume: [15, 15, 14, 13, 12, 11, 10, 8, 6, 4, 2, 1, 0],
          arpeggio: [0, -1, -2, -4, -6, -8, -10, -12, -14, -16, -18, -20, -22],
          duty: [3]
        })
      }),
      makeSfx({
        name: "explode", channel: "noise", note: 60, frames: 30,
        instrument: makeInstrument("explode", {
          volume: [15, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
          arpeggio: [0, 0, -2, -4, -6, -8, -10, -12, -14, -16, -18, -20],
          noisePeriod: 7,
          noiseMode: 0
        })
      }),
      makeSfx({
        name: "powerup", channel: "pulse2", note: 64, frames: 28,
        instrument: makeInstrument("powerup", {
          volume: [13, 14, 15, 15, 14, 14, 13, 13, 12, 11, 10, 8, 6, 4, 2, 0],
          arpeggio: [0, 4, 7, 12, 0, 4, 7, 12, 16, 19, 24, 24],
          duty: [0, 1, 2, 1]
        })
      }),
      makeSfx({
        name: "select", channel: "pulse1", note: 72, frames: 8,
        instrument: makeInstrument("select", {
          volume: [12, 12, 10, 8, 5, 2, 0],
          duty: [1]
        })
      })
    ];
  }

  function presetSong() {
    var instruments = presetInstruments();
    var song = makeSong({ name: "demo", patternRows: 16, framesPerRow: 7, instruments: instruments });

    var lead = [
      [72, 0], [null], [79, 0], [null], [76, 0], [null], [72, 0], [null],
      [74, 0], [null], [77, 0], [null], [81, 0], [null], [NOTE_OFF], [null]
    ];
    var harmony = [
      [60, 1], [null], [64, 1], [null], [67, 1], [null], [64, 1], [null],
      [62, 1], [null], [65, 1], [null], [69, 1], [null], [NOTE_OFF], [null]
    ];
    var bass = [
      [36, 2], [null], [null], [null], [43, 2], [null], [null], [null],
      [38, 2], [null], [null], [null], [45, 2], [null], [null], [null]
    ];
    var drums = [
      [60, 4], [null], [null], [60, 6], [48, 5], [null], [null], [60, 6],
      [60, 4], [null], [60, 6], [null], [48, 5], [null], [60, 6], [null]
    ];

    function fill(ch, rows) {
      var pattern = song.patterns[ch][0];
      for (var i = 0; i < rows.length && i < pattern.length; i++) {
        var r = rows[i];
        if (!r || r[0] === null || r[0] === undefined) continue;
        pattern[i] = { note: r[0], instrument: r[1] === undefined ? 0 : r[1], volume: null };
      }
    }
    fill("pulse1", lead);
    fill("pulse2", harmony);
    fill("triangle", bass);
    fill("noise", drums);
    return song;
  }


  function sfxToJson(sfx) {
    return JSON.stringify({ kind: "microstudio-chip-sfx", version: 2, sfx: sfx });
  }

  function songToJson(song) {
    return JSON.stringify({ kind: "microstudio-chip-song", version: 2, song: song });
  }

  function fromJson(text) {
    try {
      var d = JSON.parse(text);
      if (d && d.kind === "microstudio-chip-sfx") return { type: "sfx", data: d.sfx };
      if (d && d.kind === "microstudio-chip-song") return { type: "song", data: normalizeSong(d.song) };
    } catch (e) { }
    return null;
  }

  var ChipSynth = {
    CHANNELS: CHANNELS,
    BASE_CHANNELS: BASE_CHANNELS,
    EXPANSIONS: EXPANSIONS,
    EXPANSION_ORDER: EXPANSION_ORDER,
    CHANNEL_LABELS: CHANNEL_LABELS,
    CHANNEL_INFO: CHANNEL_INFO,
    CHANNEL_GAIN: CHANNEL_GAIN,
    DUTY_CYCLES: DUTY_CYCLES,
    DUTY_LABELS: DUTY_LABELS,
    NOISE_PERIODS: NOISE_PERIODS,
    DMC_PERIODS: DMC_PERIODS,
    FRAME_RATE: FRAME_RATE,
    MAX_VOLUME: MAX_VOLUME,
    NOTE_OFF: NOTE_OFF,
    NOTE_CUT: NOTE_CUT,
    INSTRUMENT_TYPES: INSTRUMENT_TYPES,
    INSTRUMENT_TYPE_LABELS: INSTRUMENT_TYPE_LABELS,
    VRC7_PATCHES: VRC7_PATCHES,
    WAVE_PRESETS: WAVE_PRESETS,
    KIT: KIT,

    channelsFor: channelsFor,
    channelKind: channelKind,
    noteName: noteName,
    plainNoteName: plainNoteName,
    isBlackKey: isBlackKey,
    noteFrequency: noteFrequency,
    isNote: isNote,
    clamp: clamp,

    makeEnvelope: makeEnvelope,
    envelopeIndex: envelopeIndex,
    envelopeValue: envelopeValue,
    makeWave: makeWave,

    makeInstrument: makeInstrument,
    cloneInstrument: cloneInstrument,
    presetForType: presetForType,
    makeSfx: makeSfx,
    makeLayer: makeLayer,
    sfxLayers: sfxLayers,
    sfxLength: sfxLength,
    makeSong: makeSong,
    normalizeSong: normalizeSong,
    presetArpeggios: presetArpeggios,
    emptyPattern: emptyPattern,
    songFrames: songFrames,
    compileSong: compileSong,

    makeSample: makeSample,
    decodeSample: decodeSample,
    encodeSample: encodeSample,
    kitSamples: kitSamples,
    kitSample: kitSample,
    hexToBytes: hexToBytes,
    bytesToHex: bytesToHex,

    Voice: Voice,
    Mix: Mix,
    registerChip: registerChip,
    registerKind: registerKind,
    registerBus: registerBus,
    KINDS: KINDS,
    BUS_TYPES: BUS_TYPES,
    panLeft: panLeft,
    panRight: panRight,
    songIsStereo: songIsStereo,
    isStereoChannel: isStereoChannel,
    monoOf: monoOf,
    MASTER_GAIN: MASTER_GAIN,
    CPU_CLOCK: CPU_CLOCK,
    polyBlep: polyBlep,
    renderSfx: renderSfx,
    renderSong: renderSong,
    renderSongAsync: renderSongAsync,
    SongRenderer: SongRenderer,
    OutputFilter: OutputFilter,
    encodeWav: encodeWav,
    wavDataUrl: wavDataUrl,

    presetInstruments: presetInstruments,
    presetSfx: presetSfx,
    presetSong: presetSong,

    sfxToJson: sfxToJson,
    songToJson: songToJson,
    fromJson: fromJson
  };

  root.ChipSynth = ChipSynth;
  if (typeof module === "object" && module.exports) module.exports = ChipSynth;
})(typeof window !== "undefined" ? window : globalThis);

