(function (root) {
  "use strict";

  var S = root.ChipSynth, C = root.ChipCompose;
  var H = C.sfxHelpers, ramp = H.ramp, decay = H.decay, layer = H.layer, fmPatch = H.fmPatch;
  var rng = C.rng, newSeed = C.newSeed;
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function copy(x) { return JSON.parse(JSON.stringify(x)); }


  function gate(n, on, off, level) {
    var out = [];
    for (var i = 0; i < n; i++) out.push(i % (on + off) < on ? Math.max(0, Math.round(level * (1 - i / n * 0.6))) : 0);
    return out;
  }
  function flicker(r, n, lo, hi) { var out = []; for (var i = 0; i < n; i++) out.push(Math.round(lo + r() * (hi - lo) * (1 - i / n))); return out; }

  var RECIPES = {
    fire: function (r) {
      var n = r.int(40, 70);
      return { channel: "noise", note: 60, frames: n, inst: { volume: flicker(r, n, 4, 13), noisePeriod: r.int(8, 11), noiseMode: 0, arpeggio: flicker(r, n, -2, 2) },
        layers: [layer("triangle", r.int(33, 40), 0, n, { volume: ramp(15, 15, n - 1).concat([0]), arpeggio: flicker(r, n, 0, 2) })] };
    },
    freeze: function (r) {
      var n = r.int(30, 50), arp = [];
      for (var i = 0; i < n; i++) arp.push(24 - Math.floor(i / 2) + (i % 3) * 5);
      return { channel: "pulse2", note: r.int(72, 80), frames: n, inst: { volume: decay(n, 12), arpeggio: arp, duty: [0] },
        layers: [layer("noise", 60, 0, Math.floor(n * 0.7), { volume: decay(Math.floor(n * 0.7), 7), noisePeriod: r.int(0, 2), noiseMode: 1 })] };
    },
    electric: function (r) {
      var n = r.int(20, 36), arp = [];
      for (var i = 0; i < n; i++) arp.push(r.int(-3, 14));
      return { channel: "pulse1", note: r.int(60, 72), frames: n, inst: { volume: gate(n, 2, 1, 14), arpeggio: arp, duty: [0, 3, 1, 2], dutyLoop: 0 },
        layers: [layer("noise", 60, 0, n, { volume: gate(n, 1, 2, 11), noisePeriod: r.int(1, 4), noiseMode: 1 })] };
    },
    poison: function (r) {
      var n = r.int(36, 60), arp = [];
      for (var i = 0; i < n; i++) arp.push(Math.round(Math.sin(i * 0.9) * 3) - Math.floor(i / 8));
      return { channel: "pulse2", note: r.int(45, 55), frames: n, inst: { volume: ramp(10, 12, 6).concat(decay(n - 6, 12)), arpeggio: arp, duty: [1], vibratoDepth: 6, vibratoSpeed: 9 } };
    },
    wind: function (r) {
      var n = r.int(80, 140), h = Math.floor(n / 2), arp = [];
      for (var i = 0; i < n; i++) arp.push(Math.round(Math.sin(i / 9) * 4));
      return { channel: "noise", note: 60, frames: n, inst: { volume: ramp(1, 9, h).concat(ramp(9, 0, n - h)), arpeggio: arp, noisePeriod: r.int(3, 6), noiseMode: 0 } };
    },
    quake: function (r) {
      var n = r.int(70, 120), arp = [];
      for (var i = 0; i < n; i++) arp.push(Math.round(Math.sin(i * 0.7) * 2));
      return { channel: "noise", note: 60, frames: n, inst: { volume: ramp(6, 14, 10).concat(flicker(r, n - 10, 7, 14)), noisePeriod: r.int(12, 14), noiseMode: 0 },
        layers: [layer("triangle", r.int(28, 33), 0, n, { volume: ramp(15, 15, n - 1).concat([0]), arpeggio: arp })] };
    },
    rain: function (r) {
      var n = r.int(60, 100), vol = [];
      for (var i = 0; i < n; i++) vol.push(r.chance(0.35) ? r.int(5, 11) : r.int(0, 3));
      return { channel: "noise", note: 60, frames: n, inst: { volume: vol, noisePeriod: r.int(1, 3), noiseMode: 0 } };
    },
    shield: function (r) {
      var n = r.int(34, 50), arp = [];
      for (var i = 0; i < n; i++) arp.push([0, 7, 12, 7][i % 4] + Math.floor(i / 6));
      return { channel: "pulse2", note: r.int(60, 67), frames: n, inst: { volume: ramp(3, 13, 8).concat(decay(n - 8, 13)), arpeggio: arp, duty: [2], vibratoDepth: 4, vibratoSpeed: 12 },
        layers: [layer("triangle", r.int(48, 55), 2, n - 4, { volume: ramp(15, 15, n - 5).concat([0]) }, { slide: 12 })] };
    },
    punch: function (r) {
      return { channel: "noise", note: 60, frames: 8, inst: { volume: [15, 12, 8, 5, 3, 1, 0], noisePeriod: r.int(6, 9), noiseMode: 0 },
        layers: [layer("triangle", r.int(33, 38), 0, 6, { volume: [15, 15, 15, 0] }, { slide: -7 })] };
    },
    crit: function (r) {
      var n = r.int(18, 26);
      return { channel: "noise", note: 60, frames: 10, inst: { volume: [15, 14, 11, 8, 6, 4, 2, 1, 0], noisePeriod: r.int(5, 8) },
        layers: [layer("pulse1", r.int(84, 91), 2, n, { volume: decay(n, 12), arpeggio: [0, 0, 7, 7, 12], duty: [2] }), layer("triangle", 36, 0, 6, { volume: [15, 15, 0] }, { slide: -6 })] };
    },
    ricochet: function (r) {
      var n = r.int(14, 22);
      return { channel: "pulse1", note: r.int(88, 96), frames: n, slide: -r.int(14, 24), inst: { volume: decay(n, 12), duty: [0], vibratoDepth: 3, vibratoSpeed: 14 },
        layers: [layer("noise", 60, 0, 4, { volume: [12, 8, 4, 0], noisePeriod: 1, noiseMode: 1 })] };
    },
    reload: function (r) {
      var n = r.int(24, 34), vol = [];
      for (var i = 0; i < n; i++) vol.push(i < 3 ? 13 - i * 4 : (i >= n - 5 && i < n - 2 ? 14 - (i - n + 5) * 5 : 0));
      return { channel: "noise", note: 60, frames: n, inst: { volume: vol, noisePeriod: r.int(2, 4), noiseMode: 1 },
        layers: [layer("pulse2", r.int(48, 55), 4, 8, { volume: decay(8, 8), duty: [3] }, { slide: 5 })] };
    },
    shotgun: function (r) {
      var n = r.int(30, 44);
      return { channel: "noise", note: 60, frames: n, inst: { volume: [15, 15, 14].concat(decay(n - 3, 13)), arpeggio: ramp(0, -8, n), noisePeriod: r.int(9, 12), noiseMode: 0 },
        layers: [layer("triangle", 36, 0, 10, { volume: ramp(15, 15, 9).concat([0]) }, { slide: -10 }), layer("dpcm", 48, 0, 20, {}, {})] };
    },
    machinegun: function (r) {
      var n = r.int(36, 60);
      return { channel: "noise", note: 60, frames: n, inst: { volume: gate(n, 2, 3, 15), noisePeriod: r.int(6, 9), noiseMode: 0 },
        layers: [layer("triangle", r.int(36, 42), 0, n, { volume: gate(n, 1, 4, 15) })] };
    },
    missile: function (r) {
      var n = r.int(50, 80);
      return { channel: "noise", note: 60, frames: n, inst: { volume: ramp(4, 12, n), arpeggio: ramp(0, 6, n), noisePeriod: r.int(2, 4), noiseMode: 0 },
        layers: [layer("pulse1", r.int(84, 90), 0, n, { volume: ramp(10, 6, n), duty: [0], vibratoDepth: 2, vibratoSpeed: 10 }, { slide: -r.int(10, 20) })] };
    },
    rocket: function (r) {
      var n = r.int(70, 110);
      return { channel: "noise", note: 60, frames: n, inst: { volume: ramp(8, 15, 10).concat(ramp(15, 6, n - 10)), arpeggio: ramp(-6, 8, n), noisePeriod: r.int(8, 11), noiseMode: 0 },
        layers: [layer("triangle", r.int(30, 36), 0, n, { volume: ramp(15, 15, n - 1).concat([0]) }, { slide: 24 })] };
    },
    chirp: function (r) {
      var reps = r.int(2, 3), each = r.int(6, 9), arp = [], vol = [];
      for (var k = 0; k < reps; k++) for (var i = 0; i < each + 3; i++) { arp.push(i < each ? i * 2 : 0); vol.push(i < each ? 11 - i : 0); }
      return { channel: "pulse2", note: r.int(84, 94), frames: arp.length, inst: { volume: vol, arpeggio: arp, duty: [2] } };
    },
    ghost: function (r) {
      var n = r.int(60, 100);
      return { channel: "triangle", note: r.int(62, 70), frames: n, slide: -r.int(7, 14), inst: { volume: ramp(15, 15, n - 1).concat([0]), vibratoDepth: 12, vibratoSpeed: 4 },
        layers: [layer("pulse2", r.int(74, 80), 6, n - 10, { volume: ramp(2, 6, 20).concat(decay(n - 30, 6)), duty: [1], vibratoDepth: 10, vibratoSpeed: 5 }, { slide: -12 })] };
    },
    roar: function (r) {
      var n = r.int(60, 90), arp = [];
      for (var i = 0; i < n; i++) arp.push(i % 2 ? -1 : 0);
      return { channel: "noise", note: 60, frames: n, inst: { volume: ramp(10, 15, 8).concat(decay(n - 8, 15)), arpeggio: ramp(0, -6, n), noisePeriod: r.int(11, 13), noiseMode: 0 },
        layers: [layer("pulse1", r.int(38, 44), 0, n, { volume: ramp(12, 12, n - 8).concat(decay(8, 12)), arpeggio: arp, duty: [3], vibratoDepth: 8, vibratoSpeed: 5 }, { slide: -5 })] };
    },
    squish: function (r) {
      var n = r.int(12, 18);
      return { channel: "pulse2", note: r.int(55, 62), frames: n, slide: -r.int(8, 14), inst: { volume: decay(n, 13), duty: [1], vibratoDepth: 8, vibratoSpeed: 14 },
        layers: [layer("noise", 60, 0, 6, { volume: [10, 8, 5, 2, 0], noisePeriod: r.int(4, 7) })] };
    },
    heartbeat: function (r) {
      var gap = r.int(8, 12), n = gap + 24, vol = [];
      for (var i = 0; i < n; i++) vol.push(i < 5 ? 15 - i * 3 : (i >= gap && i < gap + 6 ? 15 - (i - gap) * 3 : 0));
      return { channel: "triangle", note: r.int(33, 38), frames: n, inst: { volume: vol.map(function (v) { return Math.max(0, v); }), arpeggio: vol.map(function (v, i) { return -Math.floor((i % gap) / 2); }) } };
    },
    notify: function (r) {
      var n = r.int(20, 30), up = r.pick([4, 5, 7]), arp = [];
      for (var i = 0; i < n; i++) arp.push(i < n / 3 ? 0 : up);
      return { channel: "pulse1", note: r.int(76, 84), frames: n, inst: { volume: ramp(13, 13, Math.floor(n / 3)).concat(decay(n - Math.floor(n / 3), 13)), arpeggio: arp, duty: [2] } };
    },
    countdown: function (r) {
      var beat = r.int(18, 24), n = beat * 3 + 30, vol = [], arp = [];
      for (var i = 0; i < n; i++) {
        var b = Math.floor(i / beat), at = i % beat;
        if (b < 3) { vol.push(at < 8 ? 12 - at : 0); arp.push(0); } else { vol.push(Math.max(0, 14 - Math.floor((i - beat * 3) / 3))); arp.push(12); }
      }
      return { channel: "pulse1", note: r.int(69, 74), frames: n, inst: { volume: vol, arpeggio: arp, duty: [2] } };
    },
    fanfare: function (r) {
      var steps = r.pick([[0, 4, 7, 12], [0, 5, 9, 12], [0, 7, 12, 16]]), each = r.int(5, 7), arp = [];
      steps.forEach(function (s, k) { for (var i = 0; i < (k === steps.length - 1 ? each * 4 : each); i++) arp.push(s); });
      var n = arp.length;
      return { channel: "pulse1", note: r.int(64, 70), frames: n, inst: { volume: ramp(14, 14, n - 10).concat(decay(10, 14)), arpeggio: arp, duty: [2], vibratoDepth: 3, vibratoSpeed: 8 },
        layers: [layer("pulse2", 0, 0, n, { volume: ramp(9, 9, n - 10).concat(decay(10, 9)), arpeggio: arp.map(function (a) { return a - 5; }), duty: [1] }, {}), layer("triangle", 0, 0, n, { volume: ramp(15, 15, n - 1).concat([0]) }, {})] };
    },
    sonar: function (r) {
      var n = r.int(24, 32), note = r.int(79, 86);
      return { channel: "pulse1", note: note, frames: n, inst: { volume: decay(n, 12), duty: [2], vibratoDepth: 2, vibratoSpeed: 6 },
        layers: [layer("pulse2", note, 18, n, { volume: decay(n, 5), duty: [2] }), layer("triangle", note - 24, 0, 10, { volume: [15, 15, 15, 0] })] };
    },
    tick: function (r) {
      return { channel: "noise", note: 60, frames: 3, inst: { volume: [9, 4, 0], noisePeriod: r.int(0, 2), noiseMode: 1 } };
    },
    typewriter: function (r) {
      return { channel: "noise", note: 60, frames: 5, inst: { volume: [12, 7, 3, 1, 0], noisePeriod: r.int(2, 4), noiseMode: 0 },
        layers: [layer("pulse2", r.int(88, 96), 0, 3, { volume: [5, 3, 0], duty: [0] })] };
    },
    lock: function (r) {
      return { channel: "noise", note: 60, frames: 14, inst: { volume: [13, 6, 0, 0, 0, 0, 0, 12, 9, 5, 2, 0], noisePeriod: r.int(3, 5), noiseMode: 1 },
        layers: [layer("pulse1", r.int(52, 58), 7, 6, { volume: [10, 8, 5, 2, 0], duty: [3] })] };
    },
    glass: function (r) {
      var n = r.int(26, 40), arp = [];
      for (var i = 0; i < n; i++) arp.push(r.int(0, 24));
      return { channel: "noise", note: 60, frames: Math.floor(n / 2), inst: { volume: decay(Math.floor(n / 2), 14), noisePeriod: 0, noiseMode: 1 },
        layers: [layer("pulse1", r.int(84, 92), 0, n, { volume: flicker(r, n, 2, 12), arpeggio: arp, duty: [0] }), layer("pulse2", r.int(90, 98), 2, n - 4, { volume: flicker(r, n - 4, 1, 9), arpeggio: arp.slice(2), duty: [1] })] };
    },
    shockwave: function (r) {
      var n = r.int(40, 60);
      return { channel: "noise", note: 60, frames: n, inst: { volume: ramp(15, 0, n), noisePeriod: 13, noiseMode: 0, arpeggio: flicker(r, n, 0, 3) },
        layers: [layer("triangle", r.int(26, 30), 0, Math.floor(n * 0.7), { volume: ramp(15, 15, Math.floor(n * 0.7) - 1).concat([0]) }, { slide: -12 }),
          layer("pulse1", r.int(60, 66), 2, 16, { volume: decay(16, 12), duty: [0] }, { slide: -24 })] };
    },
    phaseshift: function (r) {
      var n = r.int(70, 100), arp = [];
      for (var i = 0; i < n; i++) arp.push(Math.round(Math.sin(i / 4) * 7) - Math.floor(i / 6));
      return { channel: "pulse2", note: r.int(64, 70), frames: n, inst: { volume: ramp(3, 14, 20).concat(decay(n - 20, 14)), arpeggio: arp, duty: [0, 1, 2, 3], dutyLoop: 0, vibratoDepth: 9, vibratoSpeed: 11 },
        layers: [layer("triangle", r.int(30, 35), 0, n, { volume: ramp(15, 15, n - 1).concat([0]) }, { slide: -7 }), layer("noise", 60, 10, n - 10, { volume: ramp(2, 9, n - 10), noisePeriod: 11, noiseMode: 1 })] };
    },
    darkcharge: function (r) {
      var n = r.int(60, 90), arp = [];
      for (var i = 0; i < n; i++) arp.push(Math.floor(i / 3) % 13 + (i % 2) * 12);
      return { channel: "pulse1", note: r.int(40, 46), frames: n, inst: { volume: ramp(4, 15, n), arpeggio: arp, duty: [2, 1], dutyLoop: 0 },
        layers: [layer("noise", 60, 0, n, { volume: ramp(1, 10, n), noisePeriod: 9, noiseMode: 0 })] };
    },
    meteor: function (r) {
      var n = r.int(50, 70), fall = Math.floor(n * 0.6);
      return { channel: "noise", note: 60, frames: fall, inst: { volume: ramp(4, 13, fall), noisePeriod: 3, noiseMode: 0, arpeggio: ramp(0, 8, fall) },
        layers: [layer("pulse2", r.int(36, 40), fall, n - fall, { volume: decay(n - fall, 15), duty: [3] }, { slide: -12 }), layer("triangle", r.int(28, 32), fall, n - fall, { volume: [15, 15, 15, 15, 0] }, { slide: -10 })] };
    },
    bossdeath: function (r) {
      var n = r.int(110, 150), arp = [];
      for (var i = 0; i < n; i++) arp.push(-Math.floor(i / 5) + (i % 4 === 0 ? 12 : 0));
      return { channel: "pulse1", note: r.int(66, 72), frames: n, inst: { volume: decay(n, 15), arpeggio: arp, duty: [2, 0], dutyLoop: 0, vibratoDepth: 6, vibratoSpeed: 8 },
        layers: [layer("noise", 60, 0, n, { volume: flicker(r, n, 4, 15), noisePeriod: 12, noiseMode: 0 }), layer("triangle", r.int(26, 30), 0, Math.floor(n / 2), { volume: ramp(15, 15, Math.floor(n / 2) - 1).concat([0]) }, { slide: -12 })] };
    },
    rebirth: function (r) {
      var n = r.int(90, 120), arp = [];
      [0, 3, 7, 10, 12, 15, 19, 22, 24].forEach(function (x) { for (var k = 0; k < 4; k++) arp.push(x); });
      return { channel: "pulse2", note: r.int(45, 50), frames: n, inst: { volume: ramp(2, 15, 30).concat(decay(n - 30, 15)), arpeggio: arp, duty: [1, 2], dutyLoop: 0, vibratoDepth: 5, vibratoSpeed: 9 },
        layers: [layer("triangle", r.int(28, 33), 0, n, { volume: ramp(15, 15, n - 1).concat([0]) }, { slide: 12 }), layer("noise", 60, 0, 40, { volume: ramp(12, 0, 40), noisePeriod: 13, noiseMode: 0 })] };
    },
    portal: function (r) {
      var n = r.int(50, 80), arp = [];
      for (var i = 0; i < n; i++) arp.push(Math.round(Math.sin(i / 3) * 5) + Math.floor(i / 5));
      return { channel: "pulse2", note: r.int(55, 62), frames: n, inst: { volume: ramp(4, 13, 10).concat(decay(n - 10, 13)), arpeggio: arp, duty: [1, 2], dutyLoop: 0, vibratoDepth: 8, vibratoSpeed: 10 },
        layers: [layer("triangle", r.int(40, 46), 0, n, { volume: ramp(15, 15, n - 1).concat([0]) }, { slide: 19 })] };
    }
  };
  var LABELS = { machinegun: "machine gun", crit: "critical hit", roar: "boss roar", phaseshift: "phase shift", darkcharge: "dark charge", bossdeath: "boss death", rebirth: "boss rises again" };
  var GROUPS = [
    { label: "Elements", items: ["fire", "freeze", "electric", "poison", "wind", "quake", "rain", "shield"] },
    { label: "Weapons", items: ["punch", "crit", "ricochet", "reload", "shotgun", "machinegun", "missile", "rocket"] },
    { label: "Creatures", items: ["chirp", "ghost", "roar", "squish", "heartbeat"] },
    { label: "Signals", items: ["notify", "countdown", "fanfare", "sonar", "tick", "typewriter", "lock", "glass", "portal"] },
    { label: "Boss battle", items: ["shockwave", "phaseshift", "darkcharge", "meteor", "bossdeath", "rebirth"] }
  ];
  Object.keys(RECIPES).forEach(function (k) {
    if (C.SFX_CATEGORIES[k]) return;
    C.SFX_CATEGORIES[k] = RECIPES[k];
    C.SFX_ORDER.push(k);
    if (LABELS[k]) C.SFX_LABELS[k] = LABELS[k];
  });
  var chipGroups = C.SFX_GROUPS.filter(function (g) { return g.label === "Expansion chips" || g.label === "16-bit"; });
  var rest = C.SFX_GROUPS.filter(function (g) { return chipGroups.indexOf(g) < 0; });
  C.SFX_GROUPS.length = 0;
  rest.concat(GROUPS).concat(chipGroups).forEach(function (g) { C.SFX_GROUPS.push(g); });


  var ERA_LABELS = { "8": "8-bit", hybrid: "8 + 16-bit", "16": "16-bit" };
  function kindOf(ch) { return S.channelKind(ch); }
  function isEight(ch) {
    var info = S.CHANNEL_INFO[ch];
    return !!info && (info.chip === "2a03" || info.chip === "gb" || info.chip === "mmc5" || info.chip === "vrc6" || info.chip === "fds" || info.chip === "n163" || info.chip === "vrc7" || info.chip === "s5b");
  }
  function eraOfSfx(sfx) {
    var ls = S.sfxLayers(sfx), eight = ls.filter(function (l) { return isEight(l.channel); }).length;
    return eight === ls.length ? "8" : (eight === 0 ? "16" : "hybrid");
  }

  var BELL_WORDS = /coin|pickup|bell|chime|gem|notify|fanfare|levelup|oneup|heal|magic|shield|freeze|sonar|select|blip|menu|text|fmcoin/;
  var ZAP_WORDS = /laser|shoot|zap|electric|ricochet|missile|charge|teleport|portal|alarm|error|robot/;
  function clean(fm) { if (fm) fm.fb = Math.min(fm.fb || 0, 3); return fm; }
  function fmFor(name, low) {
    if (low) return clean(fmPatch("FingerBass (Sonic)") || fmPatch("Chug Bass"));
    if (BELL_WORDS.test(name)) return clean(fmPatch("Celesta") || fmPatch("Marimba (Aladdin)"));
    if (ZAP_WORDS.test(name)) return clean(fmPatch("SciFi") || fmPatch("Lead4Chif (Sonic)"));
    return clean(fmPatch("Lead4Chif (Sonic)") || fmPatch("Square Click"));
  }
  function envCopy(inst) {
    return {
      volume: inst.volume.values.slice(), volumeLoop: inst.volume.loop, volumeRelease: inst.volume.release,
      arpeggio: inst.arpeggio.values.slice(), arpeggioLoop: inst.arpeggio.loop,
      pitch: inst.pitch.values.slice(), pitchLoop: inst.pitch.loop, pitchRelative: inst.pitchRelative,
      vibratoDepth: inst.vibratoDepth, vibratoSpeed: inst.vibratoSpeed
    };
  }
  function setLayer(sfx, i, l) {
    if (i === 0) {
      sfx.channel = l.channel; sfx.note = l.note; sfx.frames = l.frames; sfx.release = l.release;
      sfx.instrument = l.instrument; if (l.slide) sfx.slide = l.slide; else delete sfx.slide;
      if (l.pan !== undefined) sfx.pan = l.pan;
    } else sfx.layers[i - 1] = l;
  }
  function sampleFor(l, name) {
    var p = l.instrument.noisePeriod, long = l.frames > 30;
    if (p >= 10) return long ? { lib: "crash", root: 60 - (p - 10) * 3 } : { lib: "kick_deep", root: 60 };
    if (p >= 6) return long ? { lib: "crash", root: 64 } : { lib: "snare_metal", root: 60 };
    return long ? { lib: "splash", root: 66 } : { lib: "hat_closed", root: 60 };
  }

  function eraSfx(sfx, era, seed) {
    var r = rng(seed === undefined ? 7 : seed);
    var out = copy(sfx);
    if (!out.layers) out.layers = [];
    var name = (out.name || "") + " " + (out.category || "");
    var ls = S.sfxLayers(out);
    if (era === "16") {
      var fm = ["ym1", "ym2", "ym3", "ym4", "ym5"], smp = ["snes1", "snes2", "snes3", "snes4", "snes5"], useSnes = r.chance(0.35);
      ls.forEach(function (l, i) {
        if (!isEight(l.channel)) return;
        var k = kindOf(l.channel), inst = l.instrument, e = envCopy(inst), n = copy(l);
        if (k === "noise") {
          if (useSnes) {
            var sm = sampleFor(l, name);
            n.channel = "snes6"; n.note = sm.root;
            n.instrument = S.makeInstrument(inst.name || "noise", Object.assign(e, { type: "sample" }));
            n.instrument.lib = sm.lib; n.instrument.root = 60;
            n.instrument.snes = { adsr: false };
          } else { n.channel = "psgn"; n.instrument = copy(inst); }
        } else if (k === "dpcm") {
          n.channel = useSnes ? "snes7" : "ym6"; n.note = 60;
          n.instrument = S.makeInstrument("kick", { type: "sample", volume: [15] });
          n.instrument.lib = "kick_deep"; n.instrument.root = 60;
        } else {
          var low = k === "triangle" || l.note < 48;
          if (useSnes && !low) {
            n.channel = smp.shift() || "snes8";
            n.instrument = S.makeInstrument(inst.name || "voice", Object.assign(e, { type: "sample" }));
            n.instrument.lib = BELL_WORDS.test(name) ? "bell" : "synth_lead"; n.instrument.root = BELL_WORDS.test(name) ? 72 : 60;
            n.instrument.snes = { adsr: false, echo: true };
            out.snesEcho = out.snesEcho || { on: true, delay: 3, feedback: 40, volL: 30, volR: 30, fir: [127, 0, 0, 0, 0, 0, 0, 0] };
          } else {
            n.channel = fm.shift() || "ym5";
            n.instrument = S.makeInstrument(inst.name || "voice", Object.assign(e, { type: "opn" }));
            var p = fmFor(name, low);
            if (p) n.instrument.fm = p;
          }
        }
        setLayer(out, i, n);
      });
    } else if (era === "8") {
      var pulses = ["pulse1", "pulse2"], used = {};
      ls.forEach(function (l, i) {
        if (isEight(l.channel)) { used[l.channel] = true; return; }
      });
      pulses = pulses.filter(function (p) { return !used[p]; });
      ls.forEach(function (l, i) {
        if (isEight(l.channel)) return;
        var k = kindOf(l.channel), inst = l.instrument, e = envCopy(inst), n = copy(l);
        var drum = inst.lib && /kick|snare|hat|crash|china|ride|splash|clap|tom/.test(inst.lib) || inst.map;
        if (k === "noise" || drum) {
          n.channel = used.noise ? "dpcm" : "noise"; used.noise = true;
          n.note = n.channel === "dpcm" ? 48 : 60;
          n.instrument = S.makeInstrument(inst.name || "noise", Object.assign(e, { noisePeriod: /kick|tom/.test(inst.lib || "") ? 12 : /hat|ride/.test(inst.lib || "") ? 1 : /crash|china|splash/.test(inst.lib || "") ? 3 : (inst.noisePeriod || 6) }));
        } else {
          var low = l.note < 48 || /bass/.test(inst.lib || "");
          n.channel = low && !used.triangle ? "triangle" : (pulses.shift() || (used.triangle ? "pulse1" : "triangle"));
          used[n.channel] = true;
          n.instrument = S.makeInstrument(inst.name || "voice", Object.assign(e, { duty: [BELL_WORDS.test(name) ? 2 : 1] }));
        }
        setLayer(out, i, n);
      });
      delete out.snesEcho;
    } else {
      var base = eraSfx(out, "8", seed);
      var main = S.sfxLayers(base)[0];
      var tone = S.sfxLayers(base).filter(function (l) { var k = kindOf(l.channel); return k === "pulse" || k === "triangle"; })[0];
      if ((base.layers || []).length < 3) {
        var src = tone || main, e2 = envCopy(src.instrument);
        var body;
        if (tone) {
          body = S.makeLayer({ channel: "ym1", note: src.note - (src.note > 72 ? 12 : 0), start: src.start || 0, frames: src.frames, release: src.release, slide: src.slide || 0, volume: 11,
            instrument: S.makeInstrument("16-bit body", Object.assign(e2, { type: "opn" })) });
          var fp = fmFor(name, src.note < 48);
          if (fp) body.instrument.fm = fp;
        } else {
          var sm2 = sampleFor(src, name);
          body = S.makeLayer({ channel: "snes6", note: sm2.root, start: src.start || 0, frames: src.frames, volume: 12, instrument: S.makeInstrument("16-bit body", { type: "sample", volume: [15] }) });
          body.instrument.lib = sm2.lib; body.instrument.root = 60; body.instrument.snes = { adsr: false, echo: true };
          base.snesEcho = { on: true, delay: 3, feedback: 45, volL: 28, volR: 28, fir: [127, 0, 0, 0, 0, 0, 0, 0] };
        }
        base.layers = (base.layers || []).concat([body]);
      }
      return base;
    }
    return out;
  }


  function freeLike(sfx, ch) {
    var used = {};
    S.sfxLayers(sfx).forEach(function (l) { used[l.channel] = true; });
    var fam = { pulse1: ["pulse2", "pulse1"], pulse2: ["pulse1", "pulse2"], triangle: ["pulse2", "pulse1"], noise: ["dpcm"], ym1: ["ym2", "ym3", "ym4", "ym5"], snes1: ["snes2", "snes3", "snes4"] };
    var list = fam[ch] || (/^ym/.test(ch) ? ["ym2", "ym3", "ym4", "ym5"] : /^snes/.test(ch) ? ["snes2", "snes3", "snes4", "snes5"] : ["pulse2", "pulse1"]);
    for (var i = 0; i < list.length; i++) if (!used[list[i]]) return list[i];
    return null;
  }
  function embellish(sfx, seed, amount, force) {
    var r = rng(seed === undefined ? newSeed() : seed), a = clamp(amount === undefined ? 0.5 : amount, 0, 1);
    var out = copy(sfx);
    out.layers = out.layers || [];
    force = force || {};
    var main = S.sfxLayers(out)[0];
    var room = function () { return out.layers.length < 3; };
    if ((force.echo || r.chance(0.45 * a)) && room()) {
      var ch = freeLike(out, main.channel);
      if (ch) {
        var d = r.int(5, 10), echo = copy(main);
        out.layers.push(S.makeLayer({ channel: ch, note: echo.note, start: d, frames: echo.frames, release: echo.release, slide: echo.slide || 0, volume: 7, instrument: echo.instrument }));
        if (force.echo && room()) {
          var ch2 = freeLike(out, main.channel);
          if (ch2) out.layers.push(S.makeLayer({ channel: ch2, note: echo.note, start: d * 2, frames: echo.frames, release: echo.release, slide: echo.slide || 0, volume: 4, instrument: echo.instrument }));
        }
      }
    }
    var kind = kindOf(main.channel);
    if ((force.sub || r.chance(0.35 * a)) && room() && kind !== "noise" && main.note >= 48) {
      var subCh = isEight(main.channel) ? "triangle" : "ym3";
      if (!S.sfxLayers(out).some(function (l) { return l.channel === subCh; })) {
        var si = S.makeInstrument("sub", { type: isEight(main.channel) ? "2a03" : "opn", volume: main.instrument.volume.values.map(function (v) { return v > 0 ? 15 : 0; }), arpeggio: main.instrument.arpeggio.values.slice() });
        if (!isEight(main.channel)) si.fm = fmPatch("FingerBass (Sonic)");
        out.layers.push(S.makeLayer({ channel: subCh, note: main.note - 12, start: 0, frames: main.frames, slide: main.slide || 0, volume: 12, instrument: si }));
      }
    }
    if ((force.sparkle || r.chance(0.3 * a)) && room()) {
      var sc = freeLike(out, "pulse1");
      if (sc && sc !== "dpcm") {
        var n = Math.max(8, Math.min(40, main.frames)), arp = [];
        for (var i = 0; i < n; i++) arp.push([0, 4, 7, 12, 16][i % 5]);
        out.layers.push(S.makeLayer({ channel: sc, note: clamp(main.note + 12, 72, 96), start: r.int(0, 4), frames: n, volume: 6,
          instrument: S.makeInstrument("sparkle", { type: isEight(sc) ? "2a03" : "opn", volume: decay(n, 10), arpeggio: arp, duty: [0] }) }));
      }
    }
    if ((force.click || r.chance(0.25 * a)) && room() && kind !== "noise") {
      var nc = isEight(main.channel) ? "noise" : "psgn";
      if (!S.sfxLayers(out).some(function (l) { return l.channel === nc; })) out.layers.push(S.makeLayer({ channel: nc, note: 60, start: 0, frames: 3, volume: 10, instrument: S.makeInstrument("click", { volume: [12, 6, 0], noisePeriod: 1, noiseMode: 1 }) }));
    }
    if (force.wobble || r.chance(0.3 * a)) { out.instrument.vibratoDepth = Math.max(out.instrument.vibratoDepth, r.int(4, 10)); out.instrument.vibratoSpeed = Math.max(out.instrument.vibratoSpeed, r.int(5, 12)); }
    return out;
  }


  function readShape(l) {
    var v = l.instrument.volume.values, n = v.length, peak = 0, pi = 0;
    for (var i = 0; i < n; i++) if (v[i] > peak) { peak = v[i]; pi = i; }
    var sus = n ? v[Math.min(n - 1, Math.floor(pi + (n - pi) / 2))] : 15;
    var tail = 0; for (var j = n - 1; j > pi && v[j] < sus; j--) tail++;
    var a = l.instrument.arpeggio.values;
    return {
      length: l.frames, attack: pi, peak: peak || 15, sustain: sus, release: tail,
      sweep: (a.length ? a[a.length - 1] - a[0] : 0) + (l.slide || 0),
      vibratoDepth: l.instrument.vibratoDepth, vibratoSpeed: l.instrument.vibratoSpeed,
      timbre: kindOf(l.channel) === "noise" ? l.instrument.noisePeriod : (l.instrument.duty.values[0] || 0)
    };
  }
  function shapeLayer(l, o) {
    var n = clamp(Math.round(o.length || l.frames), 2, 600);
    if (o.length !== undefined || o.attack !== undefined || o.peak !== undefined || o.sustain !== undefined || o.release !== undefined) {
      var A = clamp(Math.round(o.attack || 0), 0, n - 1), R = clamp(Math.round(o.release === undefined ? n / 3 : o.release), 0, n - A);
      var peak = clamp(Math.round(o.peak === undefined ? 15 : o.peak), 1, 15), sus = clamp(Math.round(o.sustain === undefined ? peak : o.sustain), 0, peak);
      var vol = [];
      for (var i = 0; i < n; i++) {
        if (i < A) vol.push(Math.round(peak * (i + 1) / (A + 1)));
        else if (i < A + 3) vol.push(Math.round(peak + (sus - peak) * (i - A) / 3));
        else if (i < n - R) vol.push(sus);
        else vol.push(Math.round(sus * (n - i - 1) / Math.max(1, R)));
      }
      l.instrument.volume = S.makeEnvelope(vol);
      l.frames = n;
    }
    if (o.sweep !== undefined || o.curve !== undefined) {
      var sw = Math.round(o.sweep || 0), arp = [];
      if (sw !== 0) {
        for (var k = 0; k < n; k++) {
          var t = n <= 1 ? 1 : k / (n - 1);
          var f = o.curve === "fast" ? 1 - Math.pow(1 - t, 3) : o.curve === "slow" ? Math.pow(t, 3) : o.curve === "wave" ? t + Math.sin(t * Math.PI * 6) * 0.15 : t;
          arp.push(Math.round(sw * f));
        }
      }
      l.instrument.arpeggio = S.makeEnvelope(arp);
      l.slide = 0;
    }
    if (o.vibratoDepth !== undefined) l.instrument.vibratoDepth = clamp(Math.round(o.vibratoDepth), 0, 15);
    if (o.vibratoSpeed !== undefined) l.instrument.vibratoSpeed = clamp(Math.round(o.vibratoSpeed), 0, 15);
    if (o.timbre !== undefined) {
      if (kindOf(l.channel) === "noise") l.instrument.noisePeriod = clamp(Math.round(o.timbre), 0, 15);
      else if (l.instrument.duty) l.instrument.duty = S.makeEnvelope([clamp(Math.round(o.timbre), 0, 3)]);
    }
    return l;
  }


  var WORDS = {
    coin: "coin money cash gold ring rupee point score collect", jump: "jump hop leap", laser: "laser zap beam ray pew phaser",
    shoot: "shoot shot blaster gun fire bullet pistol", hit: "hit strike smack bonk", hurt: "hurt ouch damage pain ow",
    explosion: "explosion explode boom blast kaboom", bomb: "bomb grenade", powerup: "powerup upgrade boost", pickup: "pickup item gem get grab",
    select: "select confirm ok accept choose", blip: "blip bleep beep", menumove: "menu cursor move", menuback: "back cancel return",
    error: "error wrong buzz denied fail invalid", textblip: "text talk voice dialogue speech letter", death: "death die dead lose",
    gameover: "gameover over defeat", magic: "magic spell sparkle twinkle enchant", heal: "heal cure potion restore health",
    teleport: "teleport warp blink", levelup: "levelup level up victory win", oneup: "1up oneup extra life", charge: "charge charging build power",
    alarm: "alarm siren warning alert", footstep: "footstep step walk footsteps", dash: "dash rush sprint", whoosh: "whoosh swish swoosh swing air",
    door: "door gate chest open", bounce: "bounce boing ball", spring: "spring trampoline", splash: "splash water drip drop splosh",
    thunder: "thunder storm", engine: "engine motor car vehicle", robot: "robot computer machine droid mechanical", fmbell: "bell",
    wobble: "wobble warble alien ufo", guitarsting: "guitar riff metal chord sting", orchhit: "orchestra orchestral epic stab",
    swordslash: "sword slash blade cut katana", snesmagic: "enchantment", fire: "fire flame burn burning lava crackle",
    freeze: "freeze ice frozen cold frost snow", electric: "electric electricity lightning shock spark zapper", poison: "poison toxic acid venom bubble bubbly",
    wind: "wind breeze gust howl", quake: "quake earthquake rumble tremor avalanche collapse", rain: "rain rainfall drizzle", shield: "shield barrier protect guard armor",
    punch: "punch kick fist smash", crit: "critical crit", ricochet: "ricochet bounceoff deflect", reload: "reload cock ammo",
    shotgun: "shotgun cannon", machinegun: "machinegun minigun rapid automatic", missile: "missile incoming", rocket: "rocket launch liftoff jet",
    chirp: "chirp bird tweet", ghost: "ghost spooky haunted spirit boo", roar: "roar growl monster beast dragon boss", squish: "squish slime squash splat goo",
    heartbeat: "heartbeat heart pulse", notify: "notify notification message ding chime", countdown: "countdown ready go start", fanfare: "fanfare trumpet celebrate triumph",
    sonar: "sonar ping radar submarine", tick: "tick clock tock", typewriter: "typewriter typing type key", lock: "lock unlock latch",
    glass: "glass shatter break crash", portal: "portal vortex dimension rift",
    shockwave: "shockwave slam stomp impact quake", phaseshift: "phase transform transformation second", darkcharge: "darkness dark energy charge", meteor: "meteor comet asteroid falling",
    bossdeath: "bossdeath defeated collapse", rebirth: "rebirth revive resurrect rise rises again"
  };
  var LEXICON = {};
  Object.keys(WORDS).forEach(function (cat) { WORDS[cat].split(" ").forEach(function (w) { if (!LEXICON[w]) LEXICON[w] = cat; }); });
  var MODS = {
    higher: "high higher tiny small little squeaky cute chirpy thin", lower: "low lower deep big huge giant heavy massive bass fat",
    longer: "long longer slow lingering sustained epic drawn", shorter: "short shorter quick snappy fast tiny brief sharp",
    rising: "rising up upward ascending climbing", falling: "falling down downward descending dropping sinking",
    noisy: "noisy gritty crunchy distorted dirty rough harsh", clean: "clean pure smooth soft sine gentle",
    echo: "echo reverb cave hall space distant", wobble: "wobbly wobble vibrato shaky warbly wavy", repeat: "repeat repeating stutter rapid double triple twice thrice",
    loud: "loud powerful strong intense punchy", quiet: "quiet soft faint subtle", bright: "bright sparkly shiny happy cheerful glittery",
    dark: "dark evil scary sinister creepy ominous sad", retro8: "8bit 8-bit nes retro famicom gameboy chiptune", modern16: "16bit 16-bit genesis snes megadrive fm modern"
  };
  var MODWORD = {};
  Object.keys(MODS).forEach(function (m) { MODS[m].split(" ").forEach(function (w) { (MODWORD[w] = MODWORD[w] || []).push(m); }); });
  function editDistance(a, b) {
    var d = [];
    for (var i = 0; i <= a.length; i++) { d.push([i]); }
    for (var j = 1; j <= b.length; j++) d[0][j] = j;
    for (i = 1; i <= a.length; i++) for (j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[a.length][b.length];
  }
  function understand(text) {
    var words = String(text || "").toLowerCase().replace(/8[\s-]?bit/g, "8bit").replace(/16[\s-]?bit/g, "16bit").replace(/level up/g, "levelup").replace(/game over/g, "gameover").replace(/1[\s-]?up/g, "1up").replace(/machine gun/g, "machinegun").match(/[a-z0-9]+/g) || [];
    var cats = {}, mods = [], known = [], unknown = [], times = 0, seconds = 0;
    words.forEach(function (w, i) {
      if (/^\d+$/.test(w)) {
        var nx = words[i + 1] || "";
        if (/^times?$/.test(nx)) times = +w;
        if (/^s(ec(ond)?s?)?$/.test(nx)) seconds = +w;
        return;
      }
      if (/^(a|an|the|of|and|with|that|it|is|sound|sounds|effect|like|for|in|on|to|very|really|some|kind|my|game|times?|s|secs?|seconds?)$/.test(w)) return;
      var hit = false;
      if (LEXICON[w]) { cats[LEXICON[w]] = (cats[LEXICON[w]] || 0) + 2; known.push(w); hit = true; }
      if (MODWORD[w]) { mods.push.apply(mods, MODWORD[w]); known.push(w); hit = true; }
      if (!hit) {
        var best = null, bd = 9;
        var stem = w.replace(/(ing|ed|es|s|y)$/, "");
        [LEXICON, MODWORD].forEach(function (table) {
          Object.keys(table).forEach(function (k) {
            if (k.length < 4 && w.length > 4) return;
            var dd = Math.min(editDistance(w, k), k.indexOf(stem) === 0 && stem.length >= 4 ? 0 : 9);
            if (dd < bd) { bd = dd; best = { word: k, table: table }; }
          });
        });
        if (best && bd <= (w.length >= 6 ? 2 : 1)) {
          if (best.table === LEXICON) cats[LEXICON[best.word]] = (cats[LEXICON[best.word]] || 0) + 1;
          else mods.push.apply(mods, MODWORD[best.word]);
          known.push(w + " (" + best.word + ")");
        } else unknown.push(w);
      }
    });
    var cat = null, cs = 0;
    Object.keys(cats).forEach(function (k) { if (cats[k] > cs) { cs = cats[k]; cat = k; } });
    return { category: cat, mods: mods, known: known, unknown: unknown, times: times, seconds: seconds };
  }

  function describe(text, seed, era, creativity) {
    var u = understand(text);
    var r = rng(seed === undefined ? newSeed() : seed);
    var cat = u.category || r.pick(C.SFX_ORDER.filter(function (k) { return k.indexOf("fm") !== 0 && k.indexOf("snes") !== 0; }));
    var sfx = C.generateSfx(cat, r.int(0, 0x7fffffff));
    sfx.category = cat;
    var has = function (m) { return u.mods.indexOf(m) >= 0; };
    var count = function (m) { return u.mods.filter(function (x) { return x === m; }).length; };
    if (has("higher")) sfx = C.transposeSfx(sfx, 5 + 4 * (count("higher") - 1));
    if (has("lower")) sfx = C.transposeSfx(sfx, -(7 + 5 * (count("lower") - 1)));
    if (has("longer")) sfx = C.stretchSfx(sfx, 1.6 + 0.4 * (count("longer") - 1));
    if (has("shorter")) sfx = C.stretchSfx(sfx, 0.6);
    if (u.seconds > 0) sfx = C.stretchSfx(sfx, clamp(u.seconds * 60 / S.sfxLength(sfx), 0.2, 8));
    var main = sfx;
    if (has("rising") || has("falling")) {
      var dir = has("rising") ? 1 : -1, n = main.frames, a = main.instrument.arpeggio.values, out = [];
      for (var i = 0; i < n; i++) out.push((a.length ? a[Math.min(i, a.length - 1)] : 0) + dir * Math.round(12 * i / Math.max(1, n - 1)));
      main.instrument.arpeggio = S.makeEnvelope(out);
    }
    if (has("noisy")) {
      if (kindOf(main.channel) === "pulse") main.instrument.duty = S.makeEnvelope([3, 0, 3, 1], 0);
      sfx = embellish(sfx, r.int(0, 1e9), 0, { click: true });
      if (!S.sfxLayers(sfx).some(function (l) { return kindOf(l.channel) === "noise"; }) && (sfx.layers || []).length < 3) {
        sfx.layers = (sfx.layers || []).concat([S.makeLayer({ channel: "noise", note: 60, frames: Math.max(6, Math.floor(main.frames * 0.6)), volume: 8, instrument: S.makeInstrument("grit", { volume: decay(Math.max(6, Math.floor(main.frames * 0.6)), 10), noisePeriod: 4 }) })]);
      }
    }
    if (has("clean")) {
      S.sfxLayers(sfx).forEach(function (l, i) { if (kindOf(l.channel) === "pulse") l.instrument.duty = S.makeEnvelope([2]); });
      if (sfx.layers) sfx.layers = sfx.layers.filter(function (l) { return kindOf(l.channel) !== "noise" || kindOf(sfx.channel) === "noise"; });
    }
    if (has("wobble")) { sfx.instrument.vibratoDepth = 9; sfx.instrument.vibratoSpeed = 8; }
    if (has("bright")) sfx = embellish(sfx, r.int(0, 1e9), 0, { sparkle: true });
    if (has("dark")) { sfx = C.transposeSfx(sfx, -3); if (sfx.instrument.arpeggio.values.length) sfx.instrument.arpeggio = S.makeEnvelope(sfx.instrument.arpeggio.values.map(function (v) { return v % 12 === 4 ? v - 1 : (v % 12 === 7 ? v - 1 : v); })); }
    if (has("loud")) sfx = embellish(sfx, r.int(0, 1e9), 0, { sub: true, click: true });
    if (has("quiet")) S.sfxLayers(sfx).forEach(function (l, i) { if (i === 0) l.instrument.volume = S.makeEnvelope(l.instrument.volume.values.map(function (v) { return Math.round(v * 0.6); })); else l.volume = Math.round((l.volume || 15) * 0.6); });
    if (has("echo")) sfx = embellish(sfx, r.int(0, 1e9), 0, { echo: true });
    var reps = u.times > 1 ? Math.min(4, u.times) : (has("repeat") ? (/triple|thrice/.test(text) ? 3 : 2) : 1);
    if (reps > 1 && (sfx.layers || []).length < 4 - (reps - 1)) {
      var gap = S.sfxLength(sfx) + 2, m0 = copy(S.sfxLayers(sfx)[0]);
      for (var k = 1; k < reps; k++) {
        var ch = freeLike(sfx, m0.channel);
        if (!ch) break;
        sfx.layers = (sfx.layers || []).concat([S.makeLayer({ channel: ch, note: m0.note, start: gap * k, frames: m0.frames, release: m0.release, slide: m0.slide || 0, volume: 14, instrument: m0.instrument })]);
      }
    }
    if (creativity) sfx = embellish(sfx, r.int(0, 1e9), creativity);
    var toEra = era && era !== "auto" ? era : (has("modern16") ? "16" : has("retro8") ? "8" : null);
    if (toEra) sfx = eraSfx(sfx, toEra, r.int(0, 1e9));
    sfx.name = cat;
    return { sfx: sfx, understood: { category: cat, guessed: !u.category, mods: u.mods, known: u.known, unknown: u.unknown, era: toEra || eraOfSfx(sfx) } };
  }

  function variations(category, n, era, creativity, seed) {
    var r = rng(seed === undefined ? newSeed() : seed), out = [];
    for (var i = 0; i < n; i++) {
      var s = C.generateSfx(category, r.int(0, 0x7fffffff));
      s.category = category;
      if (creativity) s = embellish(s, r.int(0, 1e9), creativity);
      if (era) s = eraSfx(s, era, r.int(0, 1e9));
      s.name = category;
      out.push(s);
    }
    return out;
  }

  root.ChipSound = {
    RECIPES: RECIPES, GROUPS: GROUPS, ERA_LABELS: ERA_LABELS,
    eraSfx: eraSfx, eraOfSfx: eraOfSfx, embellish: embellish, readShape: readShape, shapeLayer: shapeLayer,
    understand: understand, describe: describe, variations: variations
  };
  if (typeof module === "object" && module.exports) module.exports = root.ChipSound;
})(typeof window !== "undefined" ? window : globalThis);

