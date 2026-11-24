(function (root) {
  "use strict";

  var S = root.ChipSynth;


  function rng(seed) {
    var a = (seed >>> 0) || 1;
    var f = function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    f.int = function (lo, hi) { return lo + Math.floor(f() * (hi - lo + 1)); };
    f.pick = function (list) { return list[Math.floor(f() * list.length)]; };
    f.chance = function (p) { return f() < p; };
    return f;
  }

  function newSeed() { return (Math.random() * 4294967295) >>> 0; }


  var SCALES = {
    major:       [0, 2, 4, 5, 7, 9, 11],
    minor:       [0, 2, 3, 5, 7, 8, 10],
    harmonic:    [0, 2, 3, 5, 7, 8, 11],
    dorian:      [0, 2, 3, 5, 7, 9, 10],
    phrygian:    [0, 1, 3, 5, 7, 8, 10],
    mixolydian:  [0, 2, 4, 5, 7, 9, 10],
    lydian:      [0, 2, 4, 6, 7, 9, 11],
    phrygianDom: [0, 1, 4, 5, 7, 8, 10]
  };

  var KEY_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

  function mod(n, m) { return ((n % m) + m) % m; }

  function degreeToMidi(scale, base, deg) {
    return base + 12 * Math.floor(deg / 7) + scale[mod(deg, 7)];
  }

  function midiToDegree(scale, base, midi) {
    var best = 0, bestD = 1e9;
    var approx = Math.round((midi - base) * 7 / 12);
    for (var d = approx - 3; d <= approx + 3; d++) {
      var dist = Math.abs(degreeToMidi(scale, base, d) - midi);
      if (dist < bestD) { bestD = dist; best = d; }
    }
    return best;
  }

  function triad(rootDeg) { return [rootDeg, rootDeg + 2, rootDeg + 4]; }


  var METERS = {
    "4/4": { rowsPerBar: 16, rowsPerBeat: 4, beatsPerBar: 4, strong: function (p) { return p % 8 === 0; } },
    "3/4": { rowsPerBar: 12, rowsPerBeat: 4, beatsPerBar: 3, strong: function (p) { return p === 0; } },
    "6/8": { rowsPerBar: 12, rowsPerBeat: 6, beatsPerBar: 2, strong: function (p) { return p % 6 === 0; } }
  };
  var METER = METERS["4/4"];
  var ROWS_PER_BAR = 16;
  var BARS_PER_PATTERN = 2;

  function useMeter(name) {
    METER = METERS[name] || METERS["4/4"];
    ROWS_PER_BAR = METER.rowsPerBar;
  }

  function emptyBar() { return new Array(ROWS_PER_BAR).fill(null); }


  var MOODS = {
    heroic: {
      label: "Heroic", scale: "major", bpm: [138, 156],
      verse: [[0, 4, 5, 3], [0, 3, 4, 4], [0, 5, 3, 4]],
      chorus: [[3, 4, 0, 5], [3, 4, 2, 5], [5, 3, 0, 4]],
      bridge: [[5, 3, 1, 4], [3, 3, 4, 4]],
      lead: "bright", harmony: "arp", bass: "octave", drums: "march", range: 0
    },
    adventure: {
      label: "Adventure", scale: "major", bpm: [144, 164],
      verse: [[0, 3, 0, 4], [0, 5, 3, 4], [0, 1, 3, 4]],
      chorus: [[3, 0, 4, 0], [5, 3, 0, 4], [3, 4, 5, 4]],
      bridge: [[5, 5, 3, 4], [1, 4, 0, 5]],
      lead: "bright", harmony: "arp", bass: "walk", drums: "drive", range: 0
    },
    battle: {
      label: "Battle", scale: "minor", bpm: [160, 180],
      verse: [[0, 5, 6, 4], [0, 6, 5, 6], [0, 3, 5, 4]],
      chorus: [[5, 6, 0, 0], [5, 3, 6, 4], [3, 4, 5, 6]],
      bridge: [[3, 3, 4, 4], [5, 5, 6, 6]],
      lead: "driving", harmony: "stab", bass: "eighths", drums: "rock", range: 1
    },
    boss: {
      label: "Boss fight", scale: "harmonic", bpm: [168, 190],
      verse: [[0, 0, 5, 4], [0, 1, 0, 4], [0, 5, 1, 4]],
      chorus: [[5, 4, 5, 4], [3, 4, 0, 0], [1, 4, 0, 4]],
      bridge: [[5, 5, 1, 4], [3, 1, 4, 4]],
      lead: "driving", harmony: "arp", bass: "eighths", drums: "double", range: 1
    },
    finalboss: {
      label: "Final boss", scale: "harmonic", bpm: [180, 200],
      verse: [[0, 1, 0, 4], [0, 5, 1, 4], [0, 0, 6, 4]],
      chorus: [[5, 1, 4, 0], [3, 4, 5, 4], [5, 6, 4, 4]],
      bridge: [[1, 1, 4, 4], [5, 5, 4, 4]],
      lead: "driving", harmony: "arp", bass: "syncopated", drums: "dnb", range: 1
    },
    dungeon: {
      label: "Dungeon", scale: "phrygian", bpm: [96, 112],
      verse: [[0, 1, 0, 6], [0, 5, 1, 0], [0, 0, 1, 1]],
      chorus: [[5, 6, 0, 1], [3, 1, 0, 0]],
      bridge: [[6, 5, 1, 0]],
      lead: "sparse", harmony: "pad", bass: "long", drums: "sparse", range: -1
    },
    horror: {
      label: "Horror", scale: "harmonic", bpm: [70, 88],
      verse: [[0, 0, 1, 0], [0, 5, 0, 1], [0, 3, 1, 4]],
      chorus: [[5, 1, 0, 4], [3, 1, 4, 4]],
      bridge: [[1, 1, 0, 0]],
      lead: "sparse", harmony: "pad", bass: "long", drums: "none", range: -1
    },
    mysterious: {
      label: "Mysterious", scale: "dorian", bpm: [100, 120],
      verse: [[0, 3, 0, 3], [0, 6, 3, 0], [0, 1, 3, 0]],
      chorus: [[6, 3, 0, 4], [3, 6, 0, 0]],
      bridge: [[1, 3, 6, 4]],
      lead: "sparse", harmony: "arp", bass: "long", drums: "sparse", range: 0
    },
    space: {
      label: "Space", scale: "lydian", bpm: [100, 118],
      verse: [[0, 1, 0, 1], [0, 4, 1, 0], [0, 5, 1, 4]],
      chorus: [[3, 1, 0, 0], [5, 1, 4, 0]],
      bridge: [[1, 1, 5, 5]],
      lead: "gentle", harmony: "arp", bass: "long", drums: "sparse", range: 1
    },
    underwater: {
      label: "Underwater", scale: "dorian", bpm: [92, 108], meter: "6/8",
      verse: [[0, 3, 0, 3], [0, 6, 3, 0]],
      chorus: [[3, 6, 0, 0], [6, 3, 0, 4]],
      bridge: [[1, 3, 6, 6]],
      lead: "gentle", harmony: "arp", bass: "long", drums: "light", range: 0
    },
    town: {
      label: "Town / calm", scale: "major", bpm: [104, 120],
      verse: [[0, 5, 3, 4], [0, 3, 4, 0], [0, 2, 3, 4]],
      chorus: [[3, 4, 2, 5], [3, 0, 1, 4]],
      bridge: [[5, 2, 3, 4]],
      lead: "gentle", harmony: "pad", bass: "walk", drums: "light", range: 0
    },
    shop: {
      label: "Shop", scale: "major", bpm: [112, 126], swing: true,
      verse: [[0, 5, 1, 4], [0, 3, 1, 4]],
      chorus: [[3, 3, 0, 5], [1, 4, 0, 0]],
      bridge: [[3, 4, 2, 5]],
      lead: "bright", harmony: "stab", bass: "walk", drums: "shuffle", range: 0
    },
    castle: {
      label: "Castle (waltz)", scale: "harmonic", bpm: [120, 140], meter: "3/4",
      verse: [[0, 3, 4, 0], [0, 5, 3, 4]],
      chorus: [[5, 3, 4, 0], [3, 0, 4, 4]],
      bridge: [[5, 5, 1, 4]],
      lead: "bright", harmony: "arp", bass: "octave", drums: "waltz", range: 0
    },
    snow: {
      label: "Snowfield", scale: "lydian", bpm: [96, 112], meter: "3/4",
      verse: [[0, 1, 0, 4], [0, 5, 1, 0]],
      chorus: [[3, 1, 0, 0], [5, 4, 1, 0]],
      bridge: [[1, 1, 4, 4]],
      lead: "gentle", harmony: "arp", bass: "long", drums: "light", range: 1
    },
    desert: {
      label: "Desert", scale: "phrygianDom", bpm: [110, 126],
      verse: [[0, 1, 0, 1], [0, 6, 1, 0], [0, 3, 1, 0]],
      chorus: [[5, 1, 0, 0], [3, 1, 6, 0]],
      bridge: [[6, 5, 1, 1]],
      lead: "driving", harmony: "arp", bass: "eighths", drums: "halftime", range: 0
    },
    racing: {
      label: "Racing", scale: "mixolydian", bpm: [170, 190],
      verse: [[0, 6, 3, 0], [0, 3, 6, 4]],
      chorus: [[3, 6, 0, 0], [5, 6, 3, 4]],
      bridge: [[3, 3, 6, 6]],
      lead: "driving", harmony: "stab", bass: "eighths", drums: "dnb", range: 1
    },
    puzzle: {
      label: "Puzzle", scale: "dorian", bpm: [116, 128], swing: true,
      verse: [[0, 3, 0, 3], [0, 1, 3, 4]],
      chorus: [[6, 3, 0, 4], [3, 3, 0, 0]],
      bridge: [[1, 3, 6, 4]],
      lead: "bright", harmony: "arp", bass: "walk", drums: "light", range: 0
    },
    jazzy: {
      label: "Jazzy lounge", scale: "dorian", bpm: [128, 140], swing: true,
      verse: [[0, 3, 0, 3], [1, 4, 0, 5]],
      chorus: [[3, 6, 2, 5], [1, 4, 0, 0]],
      bridge: [[5, 1, 4, 0]],
      lead: "gentle", harmony: "stab", bass: "walk", drums: "shuffle", range: 0
    },
    pirate: {
      label: "Pirate (jig)", scale: "minor", bpm: [132, 148], meter: "6/8",
      verse: [[0, 6, 0, 4], [0, 3, 6, 4]],
      chorus: [[5, 6, 0, 4], [3, 6, 4, 0]],
      bridge: [[5, 5, 6, 4]],
      lead: "bright", harmony: "stab", bass: "octave", drums: "sixeight", range: 0
    },
    pop: {
      label: "Chiptune pop", scale: "major", bpm: [150, 165],
      verse: [[0, 4, 5, 3], [5, 3, 0, 4]],
      chorus: [[3, 4, 5, 0], [3, 4, 2, 5]],
      bridge: [[5, 4, 3, 4]],
      lead: "bright", harmony: "arp", bass: "octave", drums: "disco", range: 1
    },
    sad: {
      label: "Sad", scale: "minor", bpm: [80, 96],
      verse: [[0, 5, 2, 6], [0, 3, 6, 4], [0, 5, 3, 4]],
      chorus: [[5, 2, 3, 0], [3, 0, 6, 4]],
      bridge: [[5, 6, 3, 4]],
      lead: "gentle", harmony: "pad", bass: "long", drums: "none", range: 0
    },
    victory: {
      label: "Victory", scale: "major", bpm: [140, 152],
      verse: [[0, 3, 4, 0], [0, 5, 4, 0]],
      chorus: [[3, 4, 0, 0], [5, 4, 0, 0]],
      bridge: [[3, 4, 3, 4]],
      lead: "bright", harmony: "arp", bass: "octave", drums: "march", range: 1
    },
    credits: {
      label: "Credits", scale: "major", bpm: [110, 122],
      verse: [[0, 4, 5, 3], [0, 2, 3, 4]],
      chorus: [[3, 4, 2, 5], [3, 4, 0, 0]],
      bridge: [[5, 2, 3, 4]],
      lead: "gentle", harmony: "arp", bass: "walk", drums: "light", range: 0
    },
    ninja: {
      label: "Ninja stage", scale: "minor", bpm: [172, 186],
      verse: [[0, 6, 5, 6], [0, 3, 6, 4], [0, 0, 6, 5]],
      chorus: [[5, 6, 0, 0], [3, 6, 4, 4], [5, 3, 6, 4]],
      bridge: [[3, 3, 6, 6], [5, 5, 4, 4]],
      lead: "driving", harmony: "stab", bass: "syncopated", drums: "dnb", range: 1
    },
    cyber: {
      label: "Cyber city", scale: "dorian", bpm: [128, 140],
      verse: [[0, 6, 3, 6], [0, 3, 0, 6], [0, 5, 3, 4]],
      chorus: [[3, 4, 0, 6], [5, 3, 6, 0], [3, 6, 4, 4]],
      bridge: [[3, 3, 4, 4], [6, 6, 5, 5]],
      lead: "driving", harmony: "arp", bass: "octave", drums: "drive", range: 1
    },
    sky: {
      label: "Sky temple", scale: "lydian", bpm: [118, 130],
      verse: [[0, 1, 0, 4], [0, 4, 1, 4], [0, 5, 1, 4]],
      chorus: [[3, 4, 0, 1], [5, 1, 4, 0], [1, 1, 4, 4]],
      bridge: [[5, 5, 1, 1], [3, 1, 4, 4]],
      lead: "bright", harmony: "arp", bass: "walk", drums: "light", range: 0
    },
    lava: {
      label: "Lava cavern", scale: "phrygianDom", bpm: [140, 156],
      verse: [[0, 1, 0, 6], [0, 0, 1, 1], [0, 6, 1, 0]],
      chorus: [[1, 0, 6, 0], [5, 6, 1, 0], [1, 1, 0, 0]],
      bridge: [[5, 5, 6, 6], [1, 1, 6, 4]],
      lead: "driving", harmony: "stab", bass: "eighths", drums: "rock", range: 1
    },
    title: {
      label: "Title screen", scale: "mixolydian", bpm: [120, 136],
      verse: [[0, 6, 3, 0], [0, 3, 6, 4], [0, 5, 6, 0]],
      chorus: [[3, 6, 0, 0], [5, 6, 3, 4]],
      bridge: [[3, 3, 6, 6]],
      lead: "bright", harmony: "arp", bass: "octave", drums: "drive", range: 0
    }
  };

  var MOOD_ORDER = ["heroic", "adventure", "battle", "boss", "finalboss", "dungeon", "horror",
    "mysterious", "space", "underwater", "town", "shop", "castle", "snow", "desert", "racing",
    "puzzle", "jazzy", "pirate", "pop", "sad", "victory", "credits", "title", "ninja", "cyber", "sky", "lava"];

  var CHIP_OPTIONS = [
    { value: "2a03", label: "2A03 only" },
    { value: "vrc6", label: "+ VRC6 (saw, rich pulses)" },
    { value: "vrc7", label: "+ VRC7 (FM)" },
    { value: "fds", label: "+ FDS (wavetable lead)" },
    { value: "n163", label: "+ N163 (wave harmony)" },
    { value: "mmc5", label: "+ MMC5 (echo, harmony)" },
    { value: "s5b", label: "+ Sunsoft 5B" }
  ];


  function composerInstruments(mood) {
    var I = S.makeInstrument;
    var leadDuty = mood.lead === "gentle" || mood.lead === "sparse" ? [1] : [2];
    return [
      I("lead", {
        color: "#78DC8C",
        volume: [15, 14, 13, 12, 11, 10, 7, 5, 3, 1, 0],
        volumeLoop: 5, volumeRelease: 6,
        duty: leadDuty,
        vibratoDepth: mood.lead === "gentle" ? 6 : 4,
        vibratoSpeed: 5
      }),
      I("pluck", {
        color: "#FFB050",
        volume: [12, 10, 8, 6, 4, 3, 2, 1, 0],
        duty: [1, 1, 0]
      }),
      I("pad", {
        color: "#C084FC",
        volume: [6, 8, 9, 10, 10, 9, 6, 4, 2, 0],
        volumeLoop: 4, volumeRelease: 6,
        duty: [1],
        vibratoDepth: 3, vibratoSpeed: 4
      }),
      I("bass", {
        color: "#5AA0FF",
        volume: [15, 15, 0],
        volumeLoop: 1, volumeRelease: 2
      }),
      I("kick", {
        color: "#FF8080",
        volume: [15, 12, 8, 4, 1, 0],
        arpeggio: [0, -4, -8, -12],
        noisePeriod: 11, noiseMode: 0
      }),
      I("snare", {
        color: "#F9A8D4",
        volume: [14, 11, 8, 6, 4, 2, 1, 0],
        noisePeriod: 5, noiseMode: 0
      }),
      I("hat", {
        color: "#7A8298",
        volume: [8, 4, 1, 0],
        noisePeriod: 0, noiseMode: 0
      }),
      I("crash", {
        color: "#FFE066",
        volume: [13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 3, 2, 2, 1, 1, 0],
        noisePeriod: 2, noiseMode: 0
      })
    ];
  }

  var INST = { lead: 0, pluck: 1, pad: 2, bass: 3, kick: 4, snare: 5, hat: 6, crash: 7 };

  function chipInstruments(chip, song, mood) {
    var I = S.makeInstrument, idx = {};
    function add(role, inst) { song.instruments.push(inst); idx[role] = song.instruments.length - 1; }
    var gentle = mood.lead === "gentle" || mood.lead === "sparse";
    if (chip === "vrc6") {
      add("echo", I("vrc6 echo", { type: "vrc6", color: "#FDBA74", volume: [9, 8, 7, 6, 6, 5], volumeLoop: 5, volumeRelease: 5, duty: [5] }));
      add("harm", I("vrc6 harmony", { type: "vrc6", color: "#FB923C", volume: [11, 10, 9, 9, 8, 6, 4, 2, 0], volumeLoop: 4, volumeRelease: 5, duty: [3], vibratoDepth: 3, vibratoSpeed: 5 }));
      add("saw", I("saw bass", { type: "vrc6", color: "#EA580C", volume: [8, 8, 7, 6, 6, 4, 2, 0], volumeLoop: 4, volumeRelease: 5 }));
    } else if (chip === "vrc7") {
      add("lead", I("fm lead", { type: "vrc7", color: "#F472B6", fmPatch: gentle ? 4 : 12, volume: [12] }));
      add("harm", I("fm keys", { type: "vrc7", color: "#EC4899", fmPatch: gentle ? 11 : 3, volume: [14] }));
      add("bass", I("fm bass", { type: "vrc7", color: "#DB2777", fmPatch: 13, volume: [12] }));
    } else if (chip === "fds") {
      add("lead", S.presetForType("fds", "fds lead"));
      song.instruments[idx.lead].volume = S.makeEnvelope([8, 11, 13, 13, 12, 9, 6, 3, 0], 3, 4);
    } else if (chip === "n163") {
      add("harm", I("n163 harmony", { type: "n163", color: "#60A5FA", n163WaveSize: 32, volume: [11, 11, 10, 9, 8, 6, 4, 2, 0], volumeLoop: 4, volumeRelease: 5, wave: S.makeWave("triangle", 32, 15) }));
      add("echo", I("n163 echo", { type: "n163", color: "#3B82F6", n163WaveSize: 16, volume: [8, 7, 6, 6, 5], volumeLoop: 4, volumeRelease: 4, wave: S.makeWave("sawtooth", 16, 15) }));
    } else if (chip === "mmc5") {
      add("echo", I("mmc5 echo", { color: "#A3E635", volume: [8, 7, 6, 6, 5, 3, 1, 0], volumeLoop: 4, volumeRelease: 5, duty: [2] }));
      add("harm", I("mmc5 harmony", { color: "#84CC16", volume: [10, 9, 8, 8, 7, 5, 3, 0], volumeLoop: 4, volumeRelease: 5, duty: [1] }));
    } else if (chip === "s5b") {
      add("echo", I("5b echo", { type: "s5b", color: "#FBBF24", volume: [12, 11, 11, 10], volumeLoop: 3, volumeRelease: 3 }));
      add("harm", I("5b harmony", { type: "s5b", color: "#F59E0B", volume: [13, 12, 12, 11, 8, 4, 0], volumeLoop: 3, volumeRelease: 4 }));
    }
    return idx;
  }

  function cell(note, inst, vol) {
    return { note: note, instrument: inst, volume: vol === undefined ? null : vol };
  }


  var NEXT = { 0: [3, 4, 5, 1, 5, 3], 1: [4, 4, 6, 3], 2: [5, 3, 5], 3: [4, 0, 1, 6, 4], 4: [0, 5, 3, 0], 5: [3, 1, 4, 2, 3], 6: [0, 4, 2, 5] };
  function newProgression(r, start) {
    var p = [start];
    while (p.length < 4) p.push(r.pick(NEXT[p[p.length - 1]]));
    if (p[3] === p[2]) p[3] = r.pick([4, 0, 5].filter(function (d) { return d !== p[2]; }));
    return p;
  }

  function planForm(r, targetBars, loopable) {
    var form = [];
    if (!loopable) form.push("intro");
    var shapes = [
      [["A", "B", "A", "B", "C", "B"], ["A2", "B", "C2", "B2", "A", "B2"]],
      [["A", "A2", "B", "C", "B2", "A"], ["B", "C2", "A2", "B2", "B", "A"]],
      [["A", "B", "C", "A2", "B2", "B"], ["C2", "A", "B", "A2", "B2", "B"]],
      [["A", "B", "B2", "C", "A2", "B2"], ["A", "C2", "B", "B2", "A2", "B"]],
      [["A", "C", "B", "A2", "B", "B2"], ["C2", "A", "B2", "A2", "B", "B2"]]
    ];
    var shape = r.pick(shapes);
    var core = shape[0], extra = shape[1];
    var bars = function () {
      var n = 0;
      for (var i = 0; i < form.length; i++) n += (form[i] === "intro" || form[i] === "outro") ? 4 : 8;
      return n;
    };
    var reserve = loopable ? 0 : 4;
    var i = 0;
    var src = core;
    if (targetBars < 16 + reserve) {
      if (!loopable && targetBars < 20) form.shift();
      form.push("A");
      if (!loopable) form.push("outro");
      return form;
    }
    form.push(core[0]); form.push(core[1]);
    i = 2;
    while (bars() + reserve < targetBars) {
      if (i >= src.length) { src = extra; i = 0; }
      form.push(src[i]);
      i++;
      if (form.length > 80) break;
    }
    if (!loopable) form.push("outro");
    return form;
  }

  function baseType(sec) { return sec.charAt(0); }


  var RHYTHMS = {
    "4/4": {
      bright: [
        [[0, 4], [4, 2], [6, 2], [8, 4], [12, 4]],
        [[0, 6], [6, 2], [8, 8]],
        [[0, 2], [2, 2], [4, 4], [8, 2], [10, 2], [12, 4]],
        [[0, 4], [4, 4], [8, 6], [14, 2]],
        [[0, 3], [3, 3], [6, 2], [8, 8]]
      ],
      driving: [
        [[0, 2], [2, 2], [4, 2], [6, 2], [8, 4], [12, 4]],
        [[0, 3], [3, 3], [6, 2], [8, 2], [10, 2], [12, 4]],
        [[0, 2], [2, 1], [3, 1], [4, 4], [8, 2], [10, 2], [12, 2], [14, 2]],
        [[0, 4], [4, 2], [6, 2], [8, 2], [10, 2], [12, 4]]
      ],
      gentle: [
        [[0, 8], [8, 4], [12, 4]],
        [[0, 6], [6, 2], [8, 8]],
        [[0, 4], [4, 4], [8, 8]],
        [[0, 12], [12, 4]]
      ],
      sparse: [
        [[0, 8], [12, 4]],
        [[0, 12]],
        [[0, 4], [8, 8]],
        [[4, 4], [8, 8]]
      ]
    },
    "3/4": {
      bright: [[[0, 4], [4, 4], [8, 4]], [[0, 8], [8, 4]], [[0, 4], [4, 2], [6, 2], [8, 4]], [[0, 6], [6, 2], [8, 4]]],
      driving: [[[0, 2], [2, 2], [4, 2], [6, 2], [8, 4]], [[0, 4], [4, 2], [6, 2], [8, 2], [10, 2]], [[0, 2], [2, 2], [4, 4], [8, 4]]],
      gentle: [[[0, 8], [8, 4]], [[0, 12]], [[0, 4], [4, 8]], [[0, 6], [6, 6]]],
      sparse: [[[0, 12]], [[0, 8]], [[4, 8]]]
    },
    "6/8": {
      bright: [[[0, 4], [4, 2], [6, 4], [10, 2]], [[0, 2], [2, 2], [4, 2], [6, 6]], [[0, 6], [6, 4], [10, 2]], [[0, 4], [4, 2], [6, 2], [8, 2], [10, 2]]],
      driving: [[[0, 2], [2, 2], [4, 2], [6, 2], [8, 2], [10, 2]], [[0, 4], [4, 2], [6, 4], [10, 2]], [[0, 2], [2, 2], [4, 2], [6, 6]]],
      gentle: [[[0, 6], [6, 6]], [[0, 4], [4, 2], [6, 6]], [[0, 12]]],
      sparse: [[[0, 12]], [[0, 6], [6, 6]], [[6, 6]]]
    }
  };

  function rhythmBank(style) {
    var byMeter = RHYTHMS[meterName()] || RHYTHMS["4/4"];
    return byMeter[style] || byMeter.bright;
  }

  function meterName() {
    for (var k in METERS) if (METERS[k] === METER) return k;
    return "4/4";
  }

  function nearestIn(from, allowed, dir) {
    for (var d = 0; d < 8; d++) {
      var a = from + d * (dir || 1), b = from - d * (dir || 1);
      if (allowed.indexOf(mod(a, 7)) !== -1) return a;
      if (allowed.indexOf(mod(b, 7)) !== -1) return b;
    }
    return from;
  }

  function chordTones(rootDeg) { return triad(rootDeg).map(function (d) { return mod(d, 7); }); }

  function melodyBar(r, rhythm, chordRoot, prev, lo, hi, contour) {
    var tones = chordTones(chordRoot);
    var out = [];
    var cur = prev;
    for (var i = 0; i < rhythm.length; i++) {
      var pos = rhythm[i][0];
      var strong = METER.strong(pos);
      var deg;
      if (strong || i === 0) {
        deg = nearestIn(cur + contour, tones, contour >= 0 ? 1 : -1);
      } else {
        var step = r.chance(0.7) ? 1 : 2;
        var dir = r.chance(0.75) ? (contour >= 0 ? 1 : -1) : (contour >= 0 ? -1 : 1);
        deg = cur + step * dir;
      }
      if (deg > hi) deg = nearestIn(hi - 1, tones, -1);
      if (deg < lo) deg = nearestIn(lo + 1, tones, 1);
      out.push(deg);
      cur = deg;
    }
    return out;
  }

  function leadSection(r, mood, prog, sectionType, scale, base) {
    var bank = rhythmBank(mood.lead);
    var lift = (sectionType === "B" ? 2 : 0) + (sectionType === "C" ? 1 : 0) + mood.range;
    var lo = 5 + lift, hi = 14 + lift;
    var rhythmA = r.pick(bank), rhythmB = r.pick(bank);
    var contours = [1, -1, 1, -1];
    if (r.chance(0.5)) contours = [-1, 1, 1, -1];

    var chords = prog.concat(prog);
    var degs = [], rhythms = [];
    var prev = 9 + lift;
    for (var b = 0; b < 2; b++) {
      var rh = b === 0 ? rhythmA : rhythmB;
      var d = melodyBar(r, rh, chords[b], prev, lo, hi, contours[b]);
      degs.push(d); rhythms.push(rh); prev = d[d.length - 1];
    }
    for (b = 2; b < 4; b++) {
      var src = degs[b - 2];
      var tones = chordTones(chords[b]);
      var shifted = src.map(function (x, i) {
        return i === 0 ? nearestIn(x, tones, 1) : x + (nearestIn(src[0], tones, 1) - src[0]);
      });
      shifted = shifted.map(function (x) { return Math.max(lo, Math.min(hi, x)); });
      degs.push(shifted); rhythms.push(rhythms[b - 2]);
    }
    degs.push(degs[0].slice()); rhythms.push(rhythms[0]);
    degs.push(degs[1].slice()); rhythms.push(rhythms[1]);
    var rh7 = r.pick(bank);
    var d7 = melodyBar(r, rh7, chords[6], degs[5][degs[5].length - 1], lo, hi, -1);
    degs.push(d7); rhythms.push(rh7);
    var land = nearestIn(degs[6][degs[6].length - 1], [0], -1);
    if (land < lo) land += 7;
    degs.push([land]); rhythms.push([[0, ROWS_PER_BAR - 4]]);

    smoothJoins(degs, lo, hi);
    return { degs: degs, rhythms: rhythms };
  }

  function smoothJoins(degs, lo, hi) {
    for (var b = 1; b < degs.length; b++) {
      var prev = degs[b - 1][degs[b - 1].length - 1], bar = degs[b];
      if (!bar.length) continue;
      var guard = 0;
      while (Math.abs(bar[0] - prev) > 7 && guard++ < 3) {
        var dir = bar[0] > prev ? -7 : 7;
        var fits = bar.every(function (d) { return d + dir >= lo - 3 && d + dir <= hi + 3; });
        if (fits) for (var i = 0; i < bar.length; i++) bar[i] += dir;
        else bar[0] += dir;
      }
    }
  }

  function varyLead(r, lead, prog, lo, hi) {
    var degs = lead.degs.map(function (bar) { return bar.slice(); });
    for (var b = 4; b < 7; b++) {
      var tones = chordTones(prog[b % 4]);
      for (var i = 1; i < degs[b].length; i++) {
        if (r.chance(0.45)) degs[b][i] = Math.max(lo, Math.min(hi, degs[b][i] + (r.chance(0.5) ? 1 : -1)));
      }
      degs[b][0] = nearestIn(degs[b][0], tones, 1);
    }
    smoothJoins(degs, lo, hi);
    return { degs: degs, rhythms: lead.rhythms };
  }

  function writeLeadBars(lead, scale, base, out) {
    for (var b = 0; b < lead.degs.length; b++) {
      var bar = emptyBar();
      var rh = lead.rhythms[b];
      for (var i = 0; i < lead.degs[b].length && i < rh.length; i++) {
        var pos = rh[i][0], len = rh[i][1];
        bar[pos] = cell(degreeToMidi(scale, base, lead.degs[b][i]), INST.lead);
        var end = pos + len;
        var next = i + 1 < rh.length ? rh[i + 1][0] : ROWS_PER_BAR;
        if (end < next && end < ROWS_PER_BAR) bar[end] = cell(S.NOTE_OFF, INST.lead);
      }
      out.push(bar);
    }
  }


  function harmonyBar(style, r, chordRoot, scale, base, bar, isChange) {
    var out = emptyBar();
    var notes = triad(chordRoot).map(function (d) { return degreeToMidi(scale, base, d); });
    var RB = ROWS_PER_BAR;
    if (style === "arp") {
      var shape = [0, 1, 2, 1];
      if (r.chance(0.4)) shape = [0, 1, 2, 3];
      if (RB === 12 && r.chance(0.5)) shape = [0, 1, 2];
      var up = notes.concat([notes[0] + 12]);
      for (var i = 0; i < RB; i++) out[i] = cell(up[shape[i % shape.length]], INST.pluck, 8);
    } else if (style === "stab") {
      var hits = RB === 16 ? [2, 6, 10, 14] : (METER === METERS["6/8"] ? [2, 4, 8, 10] : [4, 8]);
      hits.forEach(function (p, k) { out[p] = cell(notes[k % 2 === 0 ? 1 : 2], INST.pluck, 10); });
    } else {
      out[0] = cell(notes[1], INST.pad, 9);
      out[RB / 2] = cell(notes[2], INST.pad, 8);
      out[RB - 1] = cell(S.NOTE_OFF, INST.pad);
    }
    return out;
  }

  function bassBar(style, r, chordRoot, nextRoot, scale, base) {
    var out = emptyBar();
    var RB = ROWS_PER_BAR;
    var root = degreeToMidi(scale, base, chordRoot);
    var fifth = degreeToMidi(scale, base, chordRoot + 4);
    var i;
    if (style === "long") {
      out[0] = cell(root, INST.bass);
      out[RB - 2] = cell(S.NOTE_OFF, INST.bass);
    } else if (style === "octave") {
      for (i = 0; i < RB; i += 2) out[i] = cell(i % 4 === 0 ? root : root + 12, INST.bass);
    } else if (style === "eighths") {
      for (i = 0; i < RB; i += 2) out[i] = cell(i === RB - 4 && r.chance(0.5) ? fifth : root, INST.bass);
    } else if (style === "syncopated") {
      [0, 3, 6, 8, 11, 14].forEach(function (p, k) { if (p < RB) out[p] = cell(k === 3 ? root + 12 : (k === 5 ? fifth : root), INST.bass); });
    } else {
      var next = degreeToMidi(scale, base, nextRoot);
      var approach = degreeToMidi(scale, base, next > root ? nextRoot - 1 : nextRoot + 1);
      if (approach === root || approach === next) approach = fifth;
      out[0] = cell(root, INST.bass);
      out[4] = cell(fifth, INST.bass);
      if (RB === 16) { out[8] = cell(root + 12, INST.bass); out[12] = cell(approach, INST.bass); } else out[8] = cell(approach, INST.bass);
    }
    return out;
  }

  var BEATS = {
    rock:     "k.h.s.h.k.k.s.h.",
    march:    "k...s..sk...s.ss",
    drive:    "k.h.s.hkk.h.s.h.",
    double:   "kkh.skhkkkh.skhs",
    sparse:   "k.......h.......",
    light:    "h.h.s.h.h.h.s.h.",
    shuffle:  "k..hs.hkk..hs.h.",
    halftime: "k.h.h.h.s.h.h.h.",
    dnb:      "k.h.s.hkh.k.s.hs",
    disco:    "khhhskhhkhhhskhh",
    none:     "................",
    waltz:    "k...s...s...",
    sixeight: "k.h.h.s.h.h.",
    sparse12: "k.....h.....",
    light12:  "h.h.s.h.h.s.",
    rock12:   "k.h.s.k.h.s.",
    none12:   "............"
  };
  var FILL = { 16: "k.h.s.s.ssssssss", 12: "k.s.ssssssss" };

  function drumPattern(style) {
    var p = BEATS[style];
    if (ROWS_PER_BAR === 12) {
      if (!p || p.length !== 12) p = BEATS[style + "12"] || (METER === METERS["6/8"] ? BEATS.sixeight : BEATS.waltz);
    } else if (!p || p.length !== 16) {
      p = BEATS.rock;
    }
    return p;
  }

  function drumBar(style, isFill, isTop) {
    var pat = isFill && style !== "none" ? FILL[ROWS_PER_BAR] : drumPattern(style);
    var out = emptyBar();
    for (var i = 0; i < ROWS_PER_BAR; i++) {
      var c = pat.charAt(i);
      if (c === "k") out[i] = cell(60, INST.kick);
      else if (c === "s") out[i] = cell(60, INST.snare, isFill ? 10 + (i >> 2) : null);
      else if (c === "h") out[i] = cell(60, INST.hat);
    }
    if (isTop && style !== "none") out[0] = cell(60, INST.crash);
    return out;
  }

  function dpcmBar(noiseBar, kitInst) {
    var out = emptyBar();
    for (var i = 0; i < ROWS_PER_BAR; i++) {
      var c = noiseBar[i];
      if (!c) continue;
      if (c.instrument === INST.kick) { out[i] = cell(48, kitInst); noiseBar[i] = null; }
      else if (c.instrument === INST.snare) { out[i] = cell(49, kitInst, c.volume); noiseBar[i] = cell(60, INST.hat, 6); }
    }
    return out;
  }


  function flatten(bars) { var out = []; bars.forEach(function (b) { out = out.concat(b); }); return out; }
  function unflatten(rows) {
    var out = [];
    for (var i = 0; i < rows.length; i += ROWS_PER_BAR) out.push(rows.slice(i, i + ROWS_PER_BAR));
    return out;
  }

  function echoBars(bars, delay, inst, vol) {
    var src = flatten(bars), out = new Array(src.length).fill(null);
    for (var i = 0; i < src.length; i++) {
      var c = src[i];
      if (!c || i + delay >= src.length) continue;
      out[i + delay] = c.note < 0 ? cell(c.note, inst) : cell(c.note, inst, vol);
    }
    return unflatten(out);
  }

  function shiftBars(bars, scale, base, steps, inst, vol, octave) {
    return bars.map(function (bar) {
      return bar.map(function (c) {
        if (!c) return null;
        if (c.note < 0) return cell(c.note, inst);
        var d = midiToDegree(scale, base, c.note);
        return cell(degreeToMidi(scale, base, d + steps) + (octave || 0) * 12, inst, vol);
      });
    });
  }

  function copyBars(bars, inst, transpose, vol) {
    return bars.map(function (bar) {
      return bar.map(function (c) {
        if (!c) return null;
        if (c.note < 0) return cell(c.note, inst);
        return cell(c.note + (transpose || 0), inst, vol === undefined ? c.volume : vol);
      });
    });
  }


  function defaultSettings() {
    return {
      mood: "adventure", key: -1, bpm: 0, seconds: 60, loopable: true,
      meter: "auto", swing: "auto", chip: "2a03", dpcm: false, lift: false,
      seeds: { form: newSeed(), chords: newSeed(), lead: newSeed(), harmony: newSeed(), bass: newSeed(), drums: newSeed() }
    };
  }

  function reroll(settings, part) {
    var s = JSON.parse(JSON.stringify(settings));
    if (part === "all") {
      s.seeds = defaultSettings().seeds;
    } else {
      s.seeds[part] = newSeed();
    }
    return s;
  }

  function compose(settings) {
    var st = settings || defaultSettings();
    var mood = MOODS[st.mood] || MOODS.adventure;
    var scale = SCALES[mood.scale];
    var meter = (!st.meter || st.meter === "auto") ? (mood.meter || "4/4") : st.meter;
    useMeter(meter);
    var swing = (st.swing === undefined || st.swing === "auto") ? !!mood.swing : !!st.swing;
    var chip = st.chip || "2a03";

    var rForm = rng(st.seeds.form);
    var key = st.key >= 0 ? st.key : rForm.int(0, 11);
    var bpm = st.bpm > 0 ? st.bpm : rForm.int(mood.bpm[0], mood.bpm[1]);
    var fpr = Math.max(swing ? 3 : 2, Math.min(31, Math.round(3600 / (bpm * METER.rowsPerBeat))));
    var realBpm = 3600 / (fpr * METER.rowsPerBeat);
    var secPerBar = ROWS_PER_BAR * fpr / 60;
    var targetBars = Math.max(8, Math.round(st.seconds / secPerBar));

    var leadBase = 60 + key;
    var harmBase = 48 + key;
    var bassBase = 36 + key;
    if (bassBase > 40) bassBase -= 12;

    var form = planForm(rForm, targetBars, st.loopable);

    var rChords = rng(st.seeds.chords);
    var progs = {
      A: rChords.chance(0.4) ? newProgression(rChords, 0) : rChords.pick(mood.verse),
      B: rChords.chance(0.4) ? newProgression(rChords, rChords.pick([3, 5])) : rChords.pick(mood.chorus),
      C: rChords.chance(0.4) ? newProgression(rChords, rChords.pick([1, 3, 5])) : rChords.pick(mood.bridge)
    };
    progs.intro = [0, 0, progs.A[2], progs.A[3]];
    progs.outro = [progs.B[2], 4 % 7, 0, 0];
    if (mood.scale !== "major" && mood.scale !== "mixolydian" && mood.scale !== "lydian") progs.outro[1] = 4;

    var rLead = rng(st.seeds.lead);
    var leads = {};
    ["A", "B", "C"].forEach(function (t) { leads[t] = leadSection(rLead, mood, progs[t], t, scale, leadBase); });
    var liftA = mood.range, liftB = 2 + mood.range;
    leads.A2 = varyLead(rLead, leads.A, progs.A, 5 + liftA, 14 + liftA);
    leads.B2 = varyLead(rLead, leads.B, progs.B, 5 + liftB, 14 + liftB);
    leads.C2 = varyLead(rLead, leads.C, progs.C, 6 + mood.range, 15 + mood.range);

    var rHarm = rng(st.seeds.harmony), rBass = rng(st.seeds.bass);
    var harmStyle = mood.harmony, bassStyle = mood.bass, drumStyle = mood.drums;
    var calm = mood.drums === "none" || mood.drums === "sparse" || mood.drums === "light";
    if (rHarm.chance(0.3)) harmStyle = rHarm.pick(calm ? ["pad", "arp"] : ["arp", "stab", "arp"]);
    if (rBass.chance(0.3)) bassStyle = rBass.pick(calm ? ["long", "walk", "octave"] : ["eighths", "octave", "syncopated", "walk"]);

    var expansions = chip !== "2a03" ? [chip] : [];
    var song = S.makeSong({
      name: "song", patternRows: ROWS_PER_BAR * BARS_PER_PATTERN, framesPerRow: fpr,
      rowsPerBeat: METER.rowsPerBeat, beatsPerBar: METER.beatsPerBar,
      instruments: composerInstruments(mood), expansions: expansions,
      n163Channels: 4
    });
    if (swing) {
      var sw = Math.max(1, Math.round(fpr / 3));
      song.groove = [fpr + sw, fpr - sw];
    }
    var X = chipInstruments(chip, song, mood);
    var kitInst = -1;
    if (st.dpcm) {
      song.instruments.push(S.makeInstrument("dpcm drums", { type: "dpcm", color: "#A78BFA" }));
      kitInst = song.instruments.length - 1;
      song.samples = S.kitSamples();
    }
    var chans = S.channelsFor(song);
    song.patterns = {};
    chans.forEach(function (ch) { song.patterns[ch] = []; });
    song.order = [];

    var written = {};

    function sectionBars(type) {
      var bars = (type === "intro" || type === "outro") ? 4 : 8;
      var prog = progs[type] || progs[baseType(type)];
      var chords = [];
      for (var b = 0; b < bars; b++) chords.push(prog[b % prog.length]);
      return chords;
    }

    function addPatterns(ch, bars) {
      var ids = [];
      for (var i = 0; i < bars.length; i += BARS_PER_PATTERN) {
        var p = [];
        for (var k = 0; k < BARS_PER_PATTERN; k++) {
          p = p.concat(bars[i + k] || emptyBar());
        }
        song.patterns[ch].push(p);
        ids.push(song.patterns[ch].length - 1);
      }
      return ids;
    }

    function emptyBars(n) { var o = []; for (var i = 0; i < n; i++) o.push(emptyBar()); return o; }

    function writeSection(type, transpose) {
      var wkey = type + (transpose ? "+" + transpose : "");
      if (written[wkey]) return written[wkey];
      var chords = sectionBars(type);
      var bt = baseType(type);
      var nBars = chords.length;
      var sBase = leadBase + (transpose || 0), hBase = harmBase + (transpose || 0), bBase = bassBase + (transpose || 0);

      var leadBars = [];
      if (type === "intro") {
        for (var b = 0; b < nBars; b++) leadBars.push(emptyBar());
      } else if (type === "outro") {
        var fin = [];
        var hold = ROWS_PER_BAR;
        writeLeadBars({ degs: [[9 + mood.range], [8 + mood.range], [7 + mood.range], [7 + mood.range]],
          rhythms: [[[0, hold]], [[0, hold]], [[0, hold]], [[0, hold - 4]]] }, scale, sBase, fin);
        fin[3][hold - 4] = cell(S.NOTE_OFF, INST.lead);
        leadBars = fin;
      } else {
        writeLeadBars(leads[type] || leads[bt], scale, sBase, leadBars);
      }

      var harmBars = [], bassBars = [], drumBars = [], dmcBars = [];
      for (b = 0; b < nBars; b++) {
        var hs = type === "intro" && b < 2 ? "pad" : (bt === "C" && harmStyle === "arp" ? "pad" : harmStyle);
        harmBars.push(harmonyBar(hs, rHarm, chords[b], scale, hBase, b, b === 0 || chords[b] !== chords[b - 1]));
        bassBars.push(bassBar(bassStyle, rBass, chords[b], chords[(b + 1) % nBars], scale, bBase));
        var isFill = b === nBars - 1 && type !== "outro";
        var ds = type === "intro" && b < 2 ? "sparse" : drumStyle;
        drumBars.push(drumBar(ds, isFill, b === 0 && type !== "intro"));
      }
      if (type === "outro") {
        var lastB = bassBars[nBars - 1];
        for (var q = 0; q < ROWS_PER_BAR; q++) lastB[q] = null;
        lastB[0] = cell(bBase, INST.bass);
        lastB[ROWS_PER_BAR - 4] = cell(S.NOTE_OFF, INST.bass);
        drumBars[nBars - 1] = emptyBar();
        drumBars[nBars - 1][0] = cell(60, INST.crash);
      }
      if (kitInst >= 0) drumBars.forEach(function (bar) { dmcBars.push(dpcmBar(bar, kitInst)); });

      var ids = {
        pulse1: addPatterns("pulse1", leadBars),
        pulse2: addPatterns("pulse2", harmBars),
        triangle: addPatterns("triangle", bassBars),
        noise: addPatterns("noise", drumBars),
        dpcm: addPatterns("dpcm", kitInst >= 0 ? dmcBars : emptyBars(nBars))
      };

      var quiet = type === "intro";
      if (chip === "vrc6") {
        ids.vrc6p1 = addPatterns("vrc6p1", quiet ? emptyBars(nBars) : echoBars(leadBars, 3, X.echo, 6));
        ids.vrc6p2 = addPatterns("vrc6p2", quiet ? harmBars.map(function () { return emptyBar(); }) : shiftBars(leadBars, scale, sBase, -2, X.harm, 7));
        ids.vrc6saw = addPatterns("vrc6saw", copyBars(bassBars, X.saw, 12, null));
      } else if (chip === "vrc7") {
        for (var fm = 1; fm <= 6; fm++) {
          var fb;
          if (fm === 1) fb = quiet ? emptyBars(nBars) : copyBars(leadBars, X.lead, 0, null);
          else if (fm === 2) fb = shiftBars(leadBars, scale, sBase, -2, X.harm, 10, -1);
          else if (fm === 3) fb = copyBars(bassBars, X.bass, 12, null);
          else fb = emptyBars(nBars);
          ids["fm" + fm] = addPatterns("fm" + fm, fb);
        }
      } else if (chip === "fds") {
        ids.fds = addPatterns("fds", quiet ? emptyBars(nBars) : copyBars(leadBars, X.lead, -12, 12));
      } else if (chip === "n163") {
        ids.n163w1 = addPatterns("n163w1", quiet ? emptyBars(nBars) : shiftBars(leadBars, scale, sBase, -5, X.harm, 7));
        ids.n163w2 = addPatterns("n163w2", quiet ? emptyBars(nBars) : echoBars(leadBars, 4, X.echo, 4));
      } else if (chip === "mmc5") {
        ids.mmc5p1 = addPatterns("mmc5p1", quiet ? emptyBars(nBars) : echoBars(leadBars, 3, X.echo, 7));
        ids.mmc5p2 = addPatterns("mmc5p2", quiet ? emptyBars(nBars) : shiftBars(leadBars, scale, sBase, -2, X.harm, 9));
      } else if (chip === "s5b") {
        ids.s5b1 = addPatterns("s5b1", quiet ? emptyBars(nBars) : echoBars(leadBars, 3, X.echo, 9));
        ids.s5b2 = addPatterns("s5b2", quiet ? emptyBars(nBars) : shiftBars(leadBars, scale, sBase, -2, X.harm, 10));
        ids.s5b3 = addPatterns("s5b3", emptyBars(nBars));
      }
      chans.forEach(function (ch) { if (!ids[ch]) ids[ch] = addPatterns(ch, emptyBars(nBars)); });

      if (transpose) {
        ids.noise = (written[type] || writeSection(type, 0)).noise;
      }
      written[wkey] = ids;
      return ids;
    }

    var liftAt = -1;
    if (st.lift && !st.loopable) {
      for (var fi = form.length - 1; fi >= 0; fi--) if (baseType(form[fi]) === "B") { liftAt = fi; break; }
    }

    form.forEach(function (type, fi) {
      var ids = writeSection(type, fi >= liftAt && liftAt >= 0 && type !== "outro" ? 2 : 0);
      for (var i = 0; i < ids.pulse1.length; i++) {
        var entry = {};
        chans.forEach(function (ch) { entry[ch] = ids[ch][i]; });
        song.order.push(entry);
      }
    });
    if (liftAt >= 0) form[liftAt] = form[liftAt] + "↑";

    var seconds = S.songFrames(song) / 60;
    song.name = (mood.label.split(" ")[0] || "song").toLowerCase();
    song.compose = {
      settings: st,
      summary: {
        form: form,
        key: KEY_NAMES[key] + " " + mood.scale,
        bpm: Math.round(realBpm),
        seconds: seconds,
        meter: meter,
        swing: swing,
        chip: chip
      }
    };
    useMeter("4/4");
    return song;
  }

  function formatTime(seconds) {
    var m = Math.floor(seconds / 60), s = Math.round(seconds - m * 60);
    if (s === 60) { m++; s = 0; }
    return m + ":" + (s < 10 ? "0" : "") + s;
  }


  function totalRows(song) { return song.order.length * song.patternRows; }

  function patternAt(song, ch, absRow, create) {
    var R = song.patternRows;
    var o = Math.floor(absRow / R);
    var entry = song.order[o];
    if (!entry) return null;
    if (!song.patterns[ch]) song.patterns[ch] = [];
    var idx = entry[ch] || 0;
    if (create) while (song.patterns[ch].length <= idx) song.patterns[ch].push(S.emptyPattern(R));
    return song.patterns[ch][idx] || null;
  }

  function getCell(song, ch, absRow) {
    var p = patternAt(song, ch, absRow, false);
    return p ? p[absRow % song.patternRows] : null;
  }

  function setCell(song, ch, absRow, value) {
    if (absRow < 0 || absRow >= totalRows(song)) return;
    var p = patternAt(song, ch, absRow, true);
    if (p) p[absRow % song.patternRows] = value;
  }

  function makeUnique(song, ch, o) {
    var entry = song.order[o];
    if (!entry) return -1;
    var src = song.patterns[ch][entry[ch]] || S.emptyPattern(song.patternRows);
    var shared = song.order.some(function (e, i) { return i !== o && e[ch] === entry[ch]; });
    if (!shared) return entry[ch];
    song.patterns[ch].push(JSON.parse(JSON.stringify(src)));
    entry[ch] = song.patterns[ch].length - 1;
    return entry[ch];
  }

  function notesOf(song, ch, from, to) {
    var total = totalRows(song);
    from = from === undefined ? 0 : from;
    to = to === undefined ? total : to;
    var out = [], open = null;
    for (var r = 0; r < total; r++) {
      var c = getCell(song, ch, r);
      if (!c) continue;
      if (open) { open.len = r - open.row; if (open.row + open.len > from && open.row < to) out.push(open); open = null; }
      if (S.isNote(c)) open = { row: r, len: 0, note: c.note, instrument: c.instrument, volume: c.volume, cell: c };
      if (r >= to && !open) break;
    }
    if (open) { open.len = total - open.row; if (open.row < to && open.row + open.len > from) out.push(open); }
    return out;
  }

  function stopsOf(song, ch, from, to) {
    var out = [];
    for (var r = from; r < to; r++) {
      var c = getCell(song, ch, r);
      if (c && (c.note === S.NOTE_OFF || c.note === S.NOTE_CUT)) out.push({ row: r, note: c.note });
    }
    return out;
  }

  function clearRange(song, ch, from, to) {
    var before = null;
    for (var r = from - 1; r >= 0; r--) { var c = getCell(song, ch, r); if (c) { before = c; break; } }
    for (var r2 = from; r2 < to; r2++) setCell(song, ch, r2, null);
    if (before && S.isNote(before) && from < totalRows(song)) setCell(song, ch, from, { note: S.NOTE_OFF, instrument: 0, volume: null });
  }

  function writeNote(song, ch, n, endKind) {
    var total = totalRows(song);
    var end = Math.min(total, n.row + Math.max(1, n.len));
    var after = end < total ? getCell(song, ch, end) : null;
    for (var r = n.row; r < end; r++) setCell(song, ch, r, null);
    var c = n.cell ? JSON.parse(JSON.stringify(n.cell)) : {};
    c.note = n.note;
    c.instrument = n.instrument === undefined ? 0 : n.instrument;
    if (c.volume === undefined) c.volume = n.volume === undefined ? null : n.volume;
    setCell(song, ch, n.row, c);
    if (end < total && !after) setCell(song, ch, end, { note: endKind === "cut" ? S.NOTE_CUT : S.NOTE_OFF, instrument: 0, volume: null });
  }

  function deleteNote(song, ch, n) {
    var prev = null;
    for (var r = n.row - 1; r >= 0; r--) { var c = getCell(song, ch, r); if (c) { prev = c; break; } }
    var end = n.row + n.len;
    var endCell = end < totalRows(song) ? getCell(song, ch, end) : null;
    setCell(song, ch, n.row, prev && S.isNote(prev) ? { note: S.NOTE_OFF, instrument: 0, volume: null } : null);
    if (endCell && (endCell.note === S.NOTE_OFF || endCell.note === S.NOTE_CUT) && !(prev && S.isNote(prev))) {
      setCell(song, ch, end, null);
    }
  }

  function writeNotes(song, ch, notes, from, to) {
    clearRange(song, ch, from, to);
    notes.slice().sort(function (a, b) { return a.row - b.row; }).forEach(function (n, i, arr) {
      if (n.row < from || n.row >= to) return;
      var next = i + 1 < arr.length ? arr[i + 1].row : to;
      var len = Math.max(1, Math.min(n.len, next - n.row, to - n.row));
      writeNote(song, ch, { row: n.row, len: len, note: n.note, instrument: n.instrument, volume: n.volume, cell: n.cell });
    });
  }

  function clampNote(n) { return Math.max(12, Math.min(119, n)); }


  var PROFILE_MAJOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
  var PROFILE_MINOR = [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];

  function detectKey(song, channels) {
    var hist = new Array(12).fill(0);
    (channels || S.channelsFor(song)).forEach(function (ch) {
      var k = S.channelKind(ch);
      if (k === "noise" || k === "dpcm") return;
      notesOf(song, ch).forEach(function (n) { hist[mod(n.note, 12)] += Math.min(n.len, 16); });
    });
    var best = { key: 0, scale: "major", score: -1e9 };
    for (var k = 0; k < 12; k++) {
      [["major", PROFILE_MAJOR], ["minor", PROFILE_MINOR]].forEach(function (pr) {
        var s = 0;
        for (var i = 0; i < 12; i++) s += hist[(i + k) % 12] * pr[1][i];
        if (s > best.score) best = { key: k, scale: pr[0], score: s };
      });
    }
    best.name = KEY_NAMES[best.key] + " " + best.scale;
    best.empty = hist.every(function (x) { return x === 0; });
    return best;
  }

  function keyContext(song, key) {
    key = key || detectKey(song);
    return { scale: SCALES[key.scale] || SCALES.major, base: 60 + key.key, key: key };
  }

  function chordsByBar(song, from, to, ctx) {
    var R = (song.rowsPerBeat || 4) * (song.beatsPerBar || 4);
    var out = [];
    var chans = S.channelsFor(song).filter(function (c) { var k = S.channelKind(c); return k !== "noise" && k !== "dpcm"; });
    for (var b = from; b < to; b += R) {
      var hist = new Array(7).fill(0);
      chans.forEach(function (ch) {
        notesOf(song, ch, b, b + R).forEach(function (n) {
          var s = Math.max(n.row, b), e = Math.min(n.row + n.len, b + R);
          hist[mod(midiToDegree(ctx.scale, ctx.base, n.note), 7)] += Math.max(0, e - s) * (ch === "triangle" ? 2 : 1);
        });
      });
      var bestRoot = 0, bestScore = -1;
      for (var root2 = 0; root2 < 7; root2++) {
        var sc = hist[root2] * 1.3 + hist[(root2 + 2) % 7] + hist[(root2 + 4) % 7];
        if (root2 === 0) sc += 0.5;
        if (sc > bestScore) { bestScore = sc; bestRoot = root2; }
      }
      out.push({ row: b, len: Math.min(R, to - b), root: bestRoot });
    }
    return out;
  }


  var Tools = {
    transpose: function (song, sel, semis, notesFilter) {
      var notes = notesOf(song, sel.ch, sel.from, sel.to).filter(function (n) { return n.row >= sel.from && (!notesFilter || notesFilter(n)); });
      notes.forEach(function (n) {
        var c = getCell(song, sel.ch, n.row);
        if (c && S.isNote(c)) {
          c.note = clampNote(c.note + semis);
          if (c.slide !== undefined && c.slide !== null) c.slide = clampNote(c.slide + semis);
        }
      });
      return "moved " + notes.length + " notes " + (semis > 0 ? "up " : "down ") + Math.abs(semis);
    },

    transposeDiatonic: function (song, sel, steps) {
      var ctx = keyContext(song);
      var notes = notesOf(song, sel.ch, sel.from, sel.to).filter(function (n) { return n.row >= sel.from; });
      notes.forEach(function (n) {
        var c = getCell(song, sel.ch, n.row);
        if (c && S.isNote(c)) c.note = clampNote(degreeToMidi(ctx.scale, ctx.base, midiToDegree(ctx.scale, ctx.base, c.note) + steps));
      });
      return "moved " + notes.length + " notes " + Math.abs(steps) + " scale steps in " + ctx.key.name;
    },

    harmonize: function (song, sel, dstCh, steps, instrument, volume) {
      var ctx = keyContext(song);
      var src = notesOf(song, sel.ch, sel.from, sel.to).filter(function (n) { return n.row >= sel.from; });
      var out = src.map(function (n) {
        var d = midiToDegree(ctx.scale, ctx.base, n.note);
        return { row: n.row, len: n.len, note: clampNote(degreeToMidi(ctx.scale, ctx.base, d + steps)), instrument: instrument === undefined ? n.instrument : instrument, volume: volume === undefined ? n.volume : volume };
      });
      writeNotes(song, dstCh, out, sel.from, sel.to);
      return "harmonized " + out.length + " notes onto " + S.CHANNEL_LABELS[dstCh] + " (" + ctx.key.name + ")";
    },

    echo: function (song, sel, dstCh, delay, volume, instrument) {
      var src = notesOf(song, sel.ch, sel.from, sel.to).filter(function (n) { return n.row >= sel.from; });
      var out = src.map(function (n) {
        return { row: n.row + delay, len: n.len, note: n.note, instrument: instrument === undefined ? n.instrument : instrument, volume: volume };
      }).filter(function (n) { return n.row < sel.to; });
      writeNotes(song, dstCh, out, sel.from, sel.to);
      return "echoed " + out.length + " notes onto " + S.CHANNEL_LABELS[dstCh] + ", " + delay + " rows later";
    },

    drums: function (song, sel, style, seed) {
      var R = (song.rowsPerBeat || 4) * (song.beatsPerBar || 4);
      useMeter(R === 12 ? (song.rowsPerBeat === 6 ? "6/8" : "3/4") : "4/4");
      var insts = ensureDrumInstruments(song);
      var n = 0;
      for (var b = sel.from; b < sel.to; b += R) {
        var isFill = b + R >= sel.to && sel.to - sel.from > R;
        var bar = drumBar(style, isFill, b === sel.from);
        for (var i = 0; i < R && b + i < sel.to; i++) {
          var c = bar[i];
          if (c) { c.instrument = insts[c.instrument]; n++; }
          setCell(song, "noise", b + i, c || null);
        }
      }
      useMeter("4/4");
      return "wrote " + n + " drum hits (" + style + ")";
    },

    bass: function (song, sel, style, seed) {
      var ctx = keyContext(song);
      var chords = chordsByBar(song, sel.from, sel.to, ctx);
      var r = rng(seed || newSeed());
      var R = (song.rowsPerBeat || 4) * (song.beatsPerBar || 4);
      useMeter(R === 12 ? (song.rowsPerBeat === 6 ? "6/8" : "3/4") : "4/4");
      var inst = ensureInstrument(song, "bass", { color: "#5AA0FF", volume: [15, 15, 0], volumeLoop: 1, volumeRelease: 2 });
      var base = 36 + ctx.key.key; if (base > 40) base -= 12;
      var notes = [];
      chords.forEach(function (ch, i) {
        var next = chords[i + 1] ? chords[i + 1].root : chords[0].root;
        var bar = bassBar(style, r, ch.root, next, ctx.scale, base);
        for (var k = 0; k < bar.length && k < ch.len; k++) {
          var c = bar[k];
          if (c && c.note >= 0) {
            var e = k + 1; while (e < bar.length && !bar[e]) e++;
            notes.push({ row: ch.row + k, len: Math.min(e, ch.len) - k, note: c.note, instrument: inst });
          }
        }
      });
      writeNotes(song, "triangle", notes, sel.from, sel.to);
      useMeter("4/4");
      return "wrote a " + style + " bass under " + chords.length + " bars (" + ctx.key.name + ")";
    },

    arpeggio: function (song, sel, dstCh, speed) {
      var ctx = keyContext(song);
      var chords = chordsByBar(song, sel.from, sel.to, ctx);
      var inst = ensureInstrument(song, "pluck", { color: "#FFB050", volume: [12, 10, 8, 6, 4, 3, 2, 1, 0], duty: [1, 1, 0] });
      var notes = [];
      speed = speed || 1;
      chords.forEach(function (ch) {
        var tones = triad(ch.root).map(function (d) { return degreeToMidi(ctx.scale, ctx.base - 12, d); });
        tones.push(tones[0] + 12);
        var shape = [0, 1, 2, 3, 2, 1];
        for (var k = 0, j = 0; k < ch.len; k += speed, j++) notes.push({ row: ch.row + k, len: speed, note: tones[shape[j % shape.length]], instrument: inst, volume: 8 });
      });
      writeNotes(song, dstCh, notes, sel.from, sel.to);
      return "arpeggiated " + chords.length + " bars onto " + S.CHANNEL_LABELS[dstCh];
    },

    humanize: function (song, sel, amount) {
      var r = rng(newSeed());
      var notes = notesOf(song, sel.ch, sel.from, sel.to).filter(function (n) { return n.row >= sel.from; });
      notes.forEach(function (n) {
        var c = getCell(song, sel.ch, n.row);
        var v = c.volume === null || c.volume === undefined ? 15 : c.volume;
        c.volume = Math.max(1, Math.min(15, v - r.int(0, amount || 3)));
      });
      return "varied the volume of " + notes.length + " notes";
    },

    reverse: function (song, sel) {
      var notes = notesOf(song, sel.ch, sel.from, sel.to).filter(function (n) { return n.row >= sel.from; });
      var out = notes.map(function (n) {
        var end = Math.min(sel.to, n.row + n.len);
        return { row: sel.from + (sel.to - end), len: end - n.row, note: n.note, instrument: n.instrument, volume: n.volume, cell: n.cell };
      });
      writeNotes(song, sel.ch, out, sel.from, sel.to);
      return "reversed " + out.length + " notes";
    },

    invert: function (song, sel) {
      var ctx = keyContext(song);
      var notes = notesOf(song, sel.ch, sel.from, sel.to).filter(function (n) { return n.row >= sel.from; });
      if (!notes.length) return "no notes to invert";
      var pivot = midiToDegree(ctx.scale, ctx.base, notes[0].note);
      notes.forEach(function (n) {
        var c = getCell(song, sel.ch, n.row);
        var d = midiToDegree(ctx.scale, ctx.base, c.note);
        c.note = clampNote(degreeToMidi(ctx.scale, ctx.base, pivot - (d - pivot)));
      });
      return "inverted " + notes.length + " notes around " + S.noteName(notes[0].note);
    },

    scaleTime: function (song, sel, factor) {
      var notes = notesOf(song, sel.ch, sel.from, sel.to).filter(function (n) { return n.row >= sel.from; });
      var out = notes.map(function (n) {
        return { row: sel.from + Math.round((n.row - sel.from) * factor), len: Math.max(1, Math.round(n.len * factor)), note: n.note, instrument: n.instrument, volume: n.volume, cell: n.cell };
      }).filter(function (n) { return n.row < sel.to; });
      if (factor < 1) {
        var span = Math.round((sel.to - sel.from) * factor);
        out = out.concat(out.map(function (n) { var m = JSON.parse(JSON.stringify(n)); m.row += span; return m; }).filter(function (n) { return n.row < sel.to; }));
      }
      writeNotes(song, sel.ch, out, sel.from, sel.to);
      return (factor > 1 ? "doubled" : "halved") + " the note lengths";
    },

    continueMelody: function (song, sel, seed) {
      var ctx = keyContext(song);
      var r = rng(seed || newSeed());
      var R = (song.rowsPerBeat || 4) * (song.beatsPerBar || 4);
      var len = sel.to - sel.from;
      var before = notesOf(song, sel.ch, Math.max(0, sel.from - len), sel.from).filter(function (n) { return n.row < sel.from; });
      var chords = chordsByBar(song, sel.from, sel.to, ctx);
      var prev = before.length ? midiToDegree(ctx.scale, ctx.base, before[before.length - 1].note) : 7;
      var inst = before.length ? before[before.length - 1].instrument : 0;
      var rhythms = [];
      for (var b = 0; b < chords.length; b++) {
        var bs = sel.from - len + b * R;
        var rh = before.filter(function (n) { return n.row >= bs && n.row < bs + R; }).map(function (n) { return [n.row - bs, Math.min(n.len, R - (n.row - bs))]; });
        if (!rh.length) { useMeter(R === 12 ? "3/4" : "4/4"); rh = r.pick(rhythmBank("bright")); useMeter("4/4"); }
        rhythms.push(rh);
      }
      var notes = [];
      var lo = midiToDegree(ctx.scale, ctx.base, 60) - 2, hi = lo + 11;
      chords.forEach(function (ch, i) {
        var contour = i % 2 === 0 ? 1 : -1;
        if (i === chords.length - 1) contour = -1;
        var degs = melodyBar(r, rhythms[i], ch.root, prev, lo, hi, contour);
        if (i === chords.length - 1) degs[degs.length - 1] = nearestIn(degs[degs.length - 1], [0], -1);
        rhythms[i].forEach(function (x, k) { if (k < degs.length && x[0] < ch.len) notes.push({ row: ch.row + x[0], len: x[1], note: degreeToMidi(ctx.scale, ctx.base, degs[k]), instrument: inst }); });
        prev = degs[degs.length - 1];
      });
      writeNotes(song, sel.ch, notes, sel.from, sel.to);
      return "continued the melody with " + notes.length + " notes (" + ctx.key.name + ")";
    },

    chordify: function (song, sel, arpIndex) {
      var notes = notesOf(song, sel.ch, sel.from, sel.to).filter(function (n) { return n.row >= sel.from; });
      notes.forEach(function (n) { var c = getCell(song, sel.ch, n.row); c.arp = arpIndex; });
      return "set " + notes.length + " notes to play the " + ((song.arpeggios[arpIndex] || {}).name || "arpeggio") + " chord";
    },

    legatoSlides: function (song, sel) {
      var notes = notesOf(song, sel.ch, sel.from, sel.to).filter(function (n) { return n.row >= sel.from; });
      var k = 0;
      for (var i = 0; i + 1 < notes.length; i++) {
        if (notes[i].row + notes[i].len === notes[i + 1].row) {
          getCell(song, sel.ch, notes[i].row).slide = notes[i + 1].note; k++;
        }
      }
      return "added " + k + " slides";
    },

    clearEffects: function (song, sel) {
      var n = 0;
      for (var r = sel.from; r < sel.to; r++) {
        var c = getCell(song, sel.ch, r);
        if (!c) continue;
        EFFECT_KEYS.forEach(function (k) { if (c[k] !== undefined) { delete c[k]; n++; } });
      }
      return "removed " + n + " effects";
    }
  };

  var EFFECT_KEYS = ["slide", "volSlide", "fine", "vibSpeed", "vibDepth", "duty", "arp", "speed", "delay", "cut", "legato", "modDepth", "modSpeed", "pan"];

  var EFFECTS = [
    { key: "volume", label: "Volume", short: "V", min: 0, max: 15, help: "the note's own volume, 0 to 15" },
    { key: "volSlide", label: "Volume slide", short: "A", min: 0, max: 15, help: "slide the volume to this over the note" },
    { key: "slide", label: "Pitch slide", short: "↗", note: true, help: "glide from this note to the target note over its length" },
    { key: "fine", label: "Fine pitch", short: "P", min: -64, max: 64, help: "detune, in 64ths of a semitone" },
    { key: "vibSpeed", label: "Vibrato speed", short: "4x", min: 0, max: 12, help: "0 turns vibrato off" },
    { key: "vibDepth", label: "Vibrato depth", short: "4y", min: 0, max: 15, help: "how wide the vibrato is" },
    { key: "arp", label: "Arpeggio chord", short: "0", min: -1, max: 7, help: "play one of the song's arpeggio chords" },
    { key: "duty", label: "Duty cycle", short: "V", min: -1, max: 7, help: "override the instrument's duty, -1 for none" },
    { key: "delay", label: "Note delay", short: "G", min: 0, max: 31, help: "start the note this many frames late" },
    { key: "cut", label: "Cut delay", short: "S", min: 0, max: 31, help: "stop the note this many frames in" },
    { key: "speed", label: "Speed", short: "F", min: 0, max: 31, help: "frames per row from here on, 0 for none" },
    { key: "legato", label: "No attack", short: "L", bool: true, help: "change pitch without restarting the envelopes" },
    { key: "pan", label: "Pan", short: "8", min: -64, max: 64, help: "where the note sits between the speakers, -64 left to 64 right; the Genesis and the Game Boy go left, right or both" }
  ];

  function ensureInstrument(song, name, opts) {
    for (var i = 0; i < song.instruments.length; i++) if (song.instruments[i].name === name) return i;
    song.instruments.push(S.makeInstrument(name, opts));
    return song.instruments.length - 1;
  }

  function ensureDrumInstruments(song) {
    var base = composerInstruments(MOODS.adventure);
    var map = {};
    [INST.kick, INST.snare, INST.hat, INST.crash].forEach(function (k) {
      var inst = base[k];
      map[k] = ensureInstrument(song, inst.name, {
        color: inst.color, volume: inst.volume.values, arpeggio: inst.arpeggio.values,
        noisePeriod: inst.noisePeriod, noiseMode: inst.noiseMode
      });
    });
    return map;
  }

  var DRUM_STYLES = ["rock", "drive", "march", "double", "shuffle", "halftime", "dnb", "disco", "light", "sparse", "waltz", "sixeight"];
  var BASS_STYLES = ["walk", "octave", "eighths", "syncopated", "long"];


  function ramp(from, to, n) {
    var out = [];
    for (var i = 0; i < n; i++) out.push(Math.round(from + (to - from) * (n <= 1 ? 1 : i / (n - 1))));
    return out;
  }

  function decay(n, peak) { return ramp(peak || 15, 0, n); }

  function layer(ch, note, start, frames, inst, extra) {
    var l = { channel: ch, note: note, start: start, frames: frames, instrument: S.makeInstrument("layer", inst) };
    if (extra) for (var k in extra) l[k] = extra[k];
    return S.makeLayer(l);
  }

  var SFX_CATEGORIES = {
    coin: function (r) {
      var n = r.int(10, 18);
      var jump = r.pick([5, 7, 12]);
      var arp = [];
      for (var i = 0; i < n; i++) arp.push(i < r.int(2, 5) ? 0 : jump);
      return { channel: "pulse1", note: r.int(79, 91), frames: n, inst: { volume: decay(n), arpeggio: arp, duty: [r.pick([1, 2])] } };
    },
    jump: function (r) {
      var n = r.int(12, 22);
      return { channel: "pulse2", note: r.int(55, 67), frames: n,
        inst: { volume: decay(n, 14), arpeggio: ramp(0, r.int(12, 24), n), duty: [r.pick([0, 1, 2])] } };
    },
    laser: function (r) {
      var n = r.int(8, 16);
      return { channel: "pulse1", note: r.int(84, 96), frames: n,
        inst: { volume: decay(n), arpeggio: ramp(0, -r.int(18, 36), n), duty: [r.pick([0, 1, 3])] } };
    },
    hit: function (r) {
      var n = r.int(8, 14);
      return { channel: "noise", note: 60, frames: n,
        inst: { volume: decay(n), arpeggio: ramp(0, -r.int(6, 14), n), noisePeriod: r.int(3, 7), noiseMode: r.chance(0.3) ? 1 : 0 } };
    },
    hurt: function (r) {
      var n = r.int(16, 28);
      return { channel: "pulse1", note: r.int(50, 60), frames: n,
        inst: { volume: decay(n), arpeggio: ramp(0, -r.int(14, 26), n), duty: [3, 3, 2] } };
    },
    explosion: function (r) {
      var n = r.int(28, 60);
      var d = { channel: "noise", note: 60, frames: n,
        inst: { volume: decay(n), arpeggio: ramp(0, -r.int(12, 24), n), noisePeriod: r.int(6, 10), noiseMode: 0 } };
      if (r.chance(0.6)) d.layers = [layer("triangle", r.int(36, 45), 0, r.int(10, 18), { volume: [15, 15, 15, 15, 0] }, { slide: -r.int(8, 16) })];
      return d;
    },
    powerup: function (r) {
      var n = r.int(24, 40);
      var chord = r.pick([[0, 4, 7, 12], [0, 5, 7, 12], [0, 3, 7, 12]]);
      var arp = [];
      for (var i = 0; i < n; i++) arp.push(chord[i % 4] + 12 * Math.floor(i / 8));
      return { channel: "pulse2", note: r.int(60, 67), frames: n,
        inst: { volume: ramp(12, 15, 4).concat(decay(n - 4, 15)), arpeggio: arp, duty: [0, 1, 2, 1] } };
    },
    select: function (r) {
      var n = r.int(4, 8);
      return { channel: "pulse1", note: r.int(72, 84), frames: n, inst: { volume: decay(n, 12), duty: [r.pick([1, 2])] } };
    },
    pickup: function (r) {
      var n = r.int(8, 14);
      var a = r.int(3, 5);
      return { channel: "pulse2", note: r.int(72, 84), frames: n,
        inst: { volume: decay(n, 13), arpeggio: ramp(0, 0, a).concat(ramp(r.pick([4, 5, 7]), r.pick([7, 12]), n - a)), duty: [2] } };
    },
    death: function (r) {
      var n = r.int(50, 90);
      var arp = [];
      for (var i = 0; i < n; i++) arp.push(-Math.floor(i / 6) * r.pick([1, 2]) + (i % 6 < 3 ? 0 : -1));
      return { channel: "pulse1", note: r.int(64, 72), frames: n, release: -1,
        inst: { volume: ramp(14, 0, n), arpeggio: arp, duty: [2, 2, 1, 1] } };
    },
    magic: function (r) {
      var n = r.int(30, 50);
      var arp = [];
      for (var i = 0; i < n; i++) arp.push([0, 7, 12, 19, 24][i % 5] - (i % 10 < 5 ? 0 : 5));
      return { channel: "pulse2", note: r.int(67, 76), frames: n,
        inst: { volume: ramp(8, 14, 6).concat(decay(n - 6, 14)), arpeggio: arp, duty: [0, 1], vibratoDepth: 8, vibratoSpeed: 9 } };
    },
    alarm: function (r) {
      var n = r.int(60, 120);
      var step = r.int(6, 10);
      var arp = [];
      for (var i = 0; i < n; i++) arp.push(Math.floor(i / step) % 2 === 0 ? 0 : r.pick([5, 7]));
      return { channel: "pulse1", note: r.int(72, 79), frames: n,
        inst: { volume: ramp(13, 13, n - 4).concat([9, 6, 3, 0]), arpeggio: arp, duty: [2] } };
    },
    footstep: function (r) {
      var n = r.int(3, 6);
      return { channel: "noise", note: 60, frames: n, inst: { volume: decay(n, 10), noisePeriod: r.int(8, 12), noiseMode: 0 } };
    },
    dash: function (r) {
      var n = r.int(14, 24);
      return { channel: "noise", note: 60, frames: n,
        inst: { volume: ramp(6, 12, 4).concat(decay(n - 4, 12)), arpeggio: ramp(10, -6, n), noisePeriod: r.int(2, 5), noiseMode: 0 } };
    },
    blip: function (r) {
      var n = r.int(2, 5);
      return { channel: "pulse1", note: r.int(76, 96), frames: n, inst: { volume: decay(n, 12), duty: [r.pick([0, 1, 2])] } };
    },
    shoot: function (r) {
      var n = r.int(6, 12);
      var d = { channel: "pulse2", note: r.int(72, 88), frames: n,
        inst: { volume: decay(n, 14), arpeggio: ramp(0, -r.int(8, 20), n), duty: [0, 1, 2, 3].slice(0, r.int(1, 4)) } };
      if (r.chance(0.5)) d.layers = [layer("noise", 60, 0, r.int(4, 7), { volume: decay(5, 10), noisePeriod: r.int(1, 4) })];
      return d;
    },
    bomb: function (r) {
      var n = r.int(40, 70);
      return { channel: "pulse1", note: r.int(84, 96), frames: n,
        inst: { volume: ramp(10, 10, n - 3).concat([6, 3, 0]), arpeggio: ramp(0, -r.int(30, 42), n), duty: [2] },
        layers: [layer("noise", 60, n - 2, r.int(30, 50), { volume: decay(40, 15), arpeggio: ramp(0, -16, 30), noisePeriod: r.int(7, 10) })] };
    },
    teleport: function (r) {
      var n = r.int(30, 50);
      var arp = [];
      for (var i = 0; i < n; i++) arp.push((i % 4) * r.pick([3, 4, 5]) + Math.floor(i / 2));
      return { channel: "pulse2", note: r.int(55, 64), frames: n,
        inst: { volume: ramp(6, 14, 8).concat(decay(n - 8, 14)), arpeggio: arp, duty: [0, 1, 2, 3], dutyLoop: 0, vibratoDepth: 10, vibratoSpeed: 12 } };
    },
    door: function (r) {
      var n = r.int(14, 24);
      return { channel: "noise", note: 60, frames: n,
        inst: { volume: [12, 14, 10, 8, 6, 9, 7, 5, 4, 3, 2, 1, 0], noisePeriod: r.int(10, 13), noiseMode: 0 },
        layers: [layer("triangle", r.int(38, 45), 1, r.int(6, 10), { volume: [15, 15, 0] }, { slide: -5 })] };
    },
    menumove: function (r) {
      var n = r.int(3, 6);
      return { channel: "pulse1", note: r.int(84, 91), frames: n, inst: { volume: decay(n, 10), duty: [1] } };
    },
    menuback: function (r) {
      var n = r.int(6, 10);
      return { channel: "pulse1", note: r.int(72, 79), frames: n, inst: { volume: decay(n, 11), arpeggio: ramp(0, -r.pick([5, 7]), n), duty: [2] } };
    },
    error: function (r) {
      var n = r.int(14, 22);
      var arp = [];
      for (var i = 0; i < n; i++) arp.push(Math.floor(i / (n / 2)) === 0 ? 0 : -r.pick([1, 6]));
      return { channel: "pulse1", note: r.int(52, 60), frames: n, inst: { volume: ramp(13, 13, n - 3).concat([8, 4, 0]), arpeggio: arp, duty: [3] } };
    },
    heal: function (r) {
      var n = r.int(30, 45);
      var arp = [];
      for (var i = 0; i < n; i++) arp.push([0, 4, 7, 12, 16][Math.floor(i / 3) % 5] + (Math.floor(i / 15) * 12));
      return { channel: "pulse2", note: r.int(64, 72), frames: n, inst: { volume: ramp(8, 13, 5).concat(decay(n - 5, 13)), arpeggio: arp, duty: [1, 2], vibratoDepth: 6, vibratoSpeed: 8 } };
    },
    levelup: function (r) {
      var n = r.int(48, 64);
      var notes = r.pick([[0, 4, 7, 12, 16, 19, 24], [0, 5, 9, 12, 17, 21, 24], [0, 3, 7, 12, 15, 19, 24]]);
      var arp = [];
      for (var i = 0; i < n; i++) arp.push(notes[Math.min(notes.length - 1, Math.floor(i / 5))]);
      var base = r.int(60, 67);
      return { channel: "pulse1", note: base, frames: n,
        inst: { volume: ramp(14, 14, n - 10).concat(decay(10, 14)), arpeggio: arp, duty: [2] },
        layers: [layer("pulse2", base - 12, 2, n - 4, { volume: ramp(8, 8, n - 14).concat(decay(10, 8)), arpeggio: arp.slice(), duty: [1] }, {})] };
    },
    oneup: function (r) {
      var base = r.int(72, 79);
      var seq = [0, 3, 7, 12, 10, 15];
      var arp = [];
      seq.forEach(function (s) { for (var k = 0; k < 5; k++) arp.push(s); });
      return { channel: "pulse1", note: base, frames: arp.length, inst: { volume: ramp(13, 13, arp.length - 4).concat([9, 6, 3, 0]), arpeggio: arp, duty: [2] } };
    },
    charge: function (r) {
      var n = r.int(60, 90);
      return { channel: "pulse2", note: r.int(48, 55), frames: n,
        inst: { volume: ramp(4, 14, n), arpeggio: ramp(0, r.int(24, 36), n), duty: [1, 2], dutyLoop: 0, vibratoDepth: 4, vibratoSpeed: 10 } };
    },
    whoosh: function (r) {
      var n = r.int(16, 26);
      return { channel: "noise", note: 60, frames: n,
        inst: { volume: ramp(2, 11, Math.floor(n / 2)).concat(decay(n - Math.floor(n / 2), 11)), arpeggio: ramp(-8, 6, n), noisePeriod: r.int(2, 4), noiseMode: 0 } };
    },
    thunder: function (r) {
      var n = r.int(80, 120);
      return { channel: "noise", note: 60, frames: n,
        inst: { volume: [15, 15, 13, 15, 12, 10].concat(decay(n - 6, 11)), arpeggio: ramp(0, -10, n), noisePeriod: r.int(10, 13), noiseMode: 0 },
        layers: [layer("dpcm", 48, 0, 30, {}, {})] };
    },
    splash: function (r) {
      var n = r.int(20, 34);
      return { channel: "noise", note: 60, frames: n,
        inst: { volume: [9, 14, 15].concat(decay(n - 3, 13)), arpeggio: ramp(-4, 4, n), noisePeriod: r.int(3, 6), noiseMode: 0 },
        layers: [layer("pulse2", r.int(76, 84), 0, 8, { volume: decay(8, 8), arpeggio: ramp(0, 12, 8), duty: [0] })] };
    },
    engine: function (r) {
      var n = r.int(60, 100);
      var arp = [];
      for (var i = 0; i < n; i++) arp.push(i % 2 === 0 ? 0 : -1);
      return { channel: "pulse1", note: r.int(33, 40), frames: n, inst: { volume: ramp(12, 12, n - 6).concat([10, 8, 6, 4, 2, 0]), arpeggio: arp, duty: [3, 2], dutyLoop: 0 },
        layers: [layer("noise", 60, 0, n, { volume: ramp(5, 5, n - 4).concat([4, 3, 1, 0]), noisePeriod: 12, noiseMode: 1 })] };
    },
    bounce: function (r) {
      var n = r.int(10, 16);
      return { channel: "triangle", note: r.int(48, 55), frames: n, inst: { volume: ramp(15, 15, n - 1).concat([0]) }, slide: r.int(12, 19) };
    },
    spring: function (r) {
      var n = r.int(20, 30);
      var arp = [];
      for (var i = 0; i < n; i++) arp.push(Math.round(Math.sin(i * 1.3) * (n - i) / 2) + Math.floor(i / 2));
      return { channel: "pulse2", note: r.int(55, 62), frames: n, inst: { volume: decay(n, 13), arpeggio: arp, duty: [1] } };
    },
    robot: function (r) {
      var n = r.int(24, 40);
      var arp = [];
      var steps = [0, 7, 3, 10, 5, 12];
      for (var i = 0; i < n; i++) arp.push(steps[Math.floor(i / 3) % steps.length]);
      return { channel: "pulse1", note: r.int(48, 55), frames: n, inst: { volume: ramp(12, 12, n - 4).concat([9, 6, 3, 0]), arpeggio: arp, duty: [0] } };
    },
    textblip: function (r) {
      var n = r.int(2, 4);
      return { channel: "pulse2", note: r.int(67, 84), frames: n, inst: { volume: decay(n, 9), duty: [r.pick([1, 2])] } };
    },
    gameover: function (r) {
      var seq = [0, -1, -2, -3, -5, -8, -12];
      var arp = [];
      seq.forEach(function (s, k) { for (var j = 0; j < 8 + k; j++) arp.push(s); });
      return { channel: "pulse1", note: r.int(64, 70), frames: arp.length, inst: { volume: ramp(13, 5, arp.length), arpeggio: arp, duty: [2], vibratoDepth: 5, vibratoSpeed: 6 },
        layers: [layer("triangle", r.int(40, 46), 0, arp.length, { volume: ramp(15, 15, arp.length - 1).concat([0]), arpeggio: arp }, {})] };
    },
    fmbell: function (r) {
      var n = r.int(40, 70);
      return { channel: "fm1", note: r.int(72, 84), frames: n, inst: { type: "vrc7", fmPatch: r.pick([1, 9, 11]), volume: [15] } };
    },
    fmlaser: function (r) {
      var n = r.int(14, 26);
      return { channel: "ym1", note: r.int(76, 88), frames: n, slide: -r.int(18, 30), inst: { type: "opn", fm: fmPatch(r.pick(["Lead4Chif (Sonic)", "SciFi", "Square Click"])), volume: decay(n, 15) } };
    },
    fmcoin: function (r) {
      var n = r.int(24, 40), up = r.pick([5, 7, 12]);
      var arp = [];
      for (var i = 0; i < n; i++) arp.push(i < 4 ? 0 : up);
      return { channel: "ym1", note: r.int(76, 86), frames: n, inst: { type: "opn", fm: fmPatch(r.pick(["Marimba (Aladdin)", "Celesta", "Glockenspiel", "MusicBox"])), volume: [15], arpeggio: arp } };
    },
    fmexplosion: function (r) {
      var n = r.int(40, 70);
      return { channel: "ym1", note: r.int(30, 40), frames: n, slide: -r.int(4, 12), inst: { type: "opn", fm: fmPatch(r.pick(["GunShot", "Crash (Animatics)", "Helicopter"])), volume: decay(n, 15) },
        layers: [layer("ym6", 60, 0, 40, { type: "sample", lib: "kick_deep", root: 60, volume: [15] }, {})] };
    },
    fmpower: function (r) {
      var n = r.int(30, 50);
      return { channel: "ym1", note: r.int(40, 47), frames: n, release: Math.floor(n * 0.7), inst: { type: "opn", fm: fmPatch(r.pick(["Power Chord", "Power Chord (Crunch)", "Distortion (Thunder Force IV)"])), volume: [15] },
        layers: [layer("ym6", 60, 0, 40, { type: "sample", lib: r.pick(["crash", "china"]), root: 60, volume: [15] }, {})] };
    },
    snesmagic: function (r) {
      var n = r.int(40, 70);
      var arp = [];
      [0, 4, 7, 12, 16, 19, 24].forEach(function (x) { for (var k = 0; k < 3; k++) arp.push(x); });
      return { channel: "snes1", note: r.int(72, 84), frames: n, snesEcho: { on: true, delay: 4, feedback: 70, volL: 50, volR: 50, fir: [127, 0, 0, 0, 0, 0, 0, 0] },
        inst: { type: "sample", lib: "bell", root: 72, volume: decay(n, 15), arpeggio: arp, snes: { adsr: true, ar: 15, dr: 7, sl: 7, sr: 0, echo: true } } };
    },
    swordslash: function (r) {
      var n = r.int(10, 18);
      var ring = r.int(20, 30);
      return { channel: "snes1", note: r.int(70, 82), frames: n, slide: r.int(6, 14), inst: { type: "sample", lib: r.pick(["splash", "hat_open"]), root: 60, volume: decay(n, 15) },
        layers: [layer("snes2", r.int(84, 91), 2, ring, { type: "sample", lib: "ride_bell", root: 60, volume: decay(ring, 15) }, {})] };
    },
    guitarsting: function (r) {
      var n = r.int(50, 80);
      return { channel: "snes1", note: r.pick([40, 42, 43, 45]), frames: n, release: Math.floor(n * 0.8), inst: { type: "sample", lib: "guitar_power", root: 40, volume: [15] },
        layers: [layer("snes2", 60, 0, 60, { type: "sample", lib: "crash", root: 60, volume: [15] }, {}), layer("snes3", 28, 0, n, { type: "sample", lib: "bass_pick", root: 28, volume: [15] }, {})] };
    },
    orchhit: function (r) {
      var n = r.int(30, 45);
      return { channel: "snes1", note: r.pick([60, 62, 63, 65, 67]), frames: n, inst: { type: "sample", lib: "orch_hit", root: 60, volume: [15] },
        layers: [layer("snes2", 43, 0, 50, { type: "sample", lib: "timpani", root: 43, volume: [15] }, {})] };
    },
    pcebell: function (r) {
      var n = r.int(40, 70);
      var w = [];
      for (var i = 0; i < 32; i++) w.push(Math.round(15.5 + 15.5 * (Math.sin(i / 32 * Math.PI * 2) * 0.6 + Math.sin(i / 32 * Math.PI * 6) * 0.4)));
      var note = r.int(72, 84), n2 = Math.floor(n * 0.7), n3 = Math.floor(n * 0.45);
      var bell = { type: "wave", wave: w, volume: ramp(15, 5, n).concat([0]), vibratoDepth: 3, vibratoSpeed: 7 };
      return { channel: "pce1", note: note, frames: n, inst: bell,
        layers: [layer("pce2", note + 12, 0, n2, { type: "wave", wave: w, volume: ramp(13, 4, n2).concat([0]) }, {}),
          layer("pce3", note + 19, 1, n3, { type: "wave", wave: w, volume: ramp(11, 3, n3).concat([0]) }, {})] };
    },
    gbcoin: function (r) {
      var n = r.int(14, 22);
      var arp = [];
      for (var i = 0; i < n; i++) arp.push(i < 3 ? 0 : 5);
      return { channel: "gbp1", note: r.int(81, 91), frames: n, inst: { volume: decay(n, 15), arpeggio: arp, duty: [2] } };
    },
    wobble: function (r) {
      var n = r.int(30, 50);
      return { channel: "fds", note: r.int(55, 67), frames: n, inst: { type: "fds", volume: decay(n, 15), mod: [1, 1, 1, 1, 0, 0, -1, -1, -1, -1, 0, 0, 1, 1, 1, 1, 0, 0, -1, -1, -1, -1, 0, 0, 1, 1, 1, 1, 0, 0, -1, -1], fdsModSpeed: r.int(4, 12), fdsModDepth: r.int(8, 20) } };
    }
  };

  var SFX_ORDER = ["coin", "jump", "laser", "shoot", "hit", "hurt", "explosion", "bomb", "powerup", "pickup",
    "select", "blip", "menumove", "menuback", "error", "textblip", "death", "gameover", "magic", "heal",
    "teleport", "levelup", "oneup", "charge", "alarm", "footstep", "dash", "whoosh", "door", "bounce",
    "spring", "splash", "thunder", "engine", "robot", "fmbell", "wobble",
    "fmlaser", "fmcoin", "fmexplosion", "fmpower", "snesmagic", "swordslash", "guitarsting", "orchhit", "pcebell", "gbcoin"];

  var SFX_LABELS = {
    menumove: "menu move", menuback: "menu back", textblip: "text blip", gameover: "game over",
    levelup: "level up", oneup: "1-up", fmbell: "FM bell", wobble: "FDS wobble",
    fmlaser: "FM laser", fmcoin: "FM coin", fmexplosion: "Genesis boom", fmpower: "power chord hit", snesmagic: "SNES magic",
    swordslash: "sword slash", guitarsting: "guitar sting", orchhit: "orchestra hit", pcebell: "PCE bell", gbcoin: "GB coin"
  };

  var SFX_GROUPS = [
    { label: "Action", items: ["jump", "coin", "pickup", "powerup", "shoot", "laser", "dash", "bounce", "spring", "footstep"] },
    { label: "Combat", items: ["hit", "hurt", "explosion", "bomb", "death", "charge", "magic", "heal"] },
    { label: "Interface", items: ["select", "blip", "menumove", "menuback", "error", "textblip", "alarm", "levelup", "oneup", "gameover"] },
    { label: "World", items: ["whoosh", "door", "splash", "thunder", "engine", "teleport", "robot"] },
    { label: "Expansion chips", items: ["fmbell", "wobble"] },
    { label: "16-bit", items: ["fmlaser", "fmcoin", "fmexplosion", "fmpower", "snesmagic", "swordslash", "guitarsting", "orchhit", "pcebell", "gbcoin"] }
  ];

  function fmPatch(name) {
    var p = root.ChipFM && root.ChipFM.find(name);
    return p ? JSON.parse(JSON.stringify(p.fm)) : undefined;
  }

  function buildSfx(category, d) {
    var inst = S.makeInstrument(category, d.inst);
    var sfx = S.makeSfx({
      name: category,
      channel: d.channel,
      note: d.note,
      frames: d.frames,
      release: d.release === undefined ? -1 : d.release,
      instrument: inst
    });
    if (d.slide) sfx.slide = d.slide;
    if (d.layers) sfx.layers = d.layers;
    if (d.snesEcho) sfx.snesEcho = d.snesEcho;
    return sfx;
  }

  function generateSfx(category, seed) {
    var recipe = SFX_CATEGORIES[category] || SFX_CATEGORIES.coin;
    var r = rng(seed === undefined ? newSeed() : seed);
    return buildSfx(category, recipe(r));
  }

  function mutateSfx(sfx, seed, amount) {
    var r = rng(seed === undefined ? newSeed() : seed);
    var a = amount === undefined ? 0.35 : amount;
    var out = JSON.parse(JSON.stringify(sfx));
    function nudgeLayer(l) {
      var span = Math.max(1, Math.round(8 * a));
      if (S.channelKind(l.channel) !== "noise") l.note = Math.max(24, Math.min(108, l.note + r.int(-span, span)));
      l.frames = Math.max(2, Math.round(l.frames * (1 - 0.4 * a + r() * 0.8 * a)));
      var inst = l.instrument;
      inst.arpeggio.values = inst.arpeggio.values.map(function (v) { return r.chance(0.55 * a) ? v + r.int(-2, 2) : v; });
      inst.volume.values = inst.volume.values.map(function (v) { return Math.max(0, Math.min(15, v + (r.chance(0.55 * a) ? r.int(-1, 1) : 0))); });
      if (S.channelKind(l.channel) === "noise") inst.noisePeriod = Math.max(0, Math.min(15, inst.noisePeriod + r.int(-1, 1)));
      else if (r.chance(0.8 * a) && inst.duty.values.length) inst.duty.values[0] = r.int(0, 3);
      if (r.chance(0.3 * a)) { inst.vibratoDepth = r.int(0, 10); inst.vibratoSpeed = r.int(0, 12); }
    }
    nudgeLayer(out);
    (out.layers || []).forEach(nudgeLayer);
    return out;
  }

  function stretchEnvelope(env, factor) {
    var n = env.values.length;
    if (n === 0) return env;
    var m = Math.max(1, Math.round(n * factor));
    var vals = [];
    for (var i = 0; i < m; i++) vals.push(env.values[Math.min(n - 1, Math.floor(i / factor))]);
    return {
      values: vals,
      loop: env.loop < 0 ? -1 : Math.min(m - 1, Math.round(env.loop * factor)),
      release: env.release < 0 ? -1 : Math.min(m - 1, Math.round(env.release * factor))
    };
  }

  function stretchSfx(sfx, factor) {
    var out = JSON.parse(JSON.stringify(sfx));
    function st(l) {
      l.frames = Math.max(2, Math.min(600, Math.round(l.frames * factor)));
      if (l.release >= 0) l.release = Math.round(l.release * factor);
      if (l.start) l.start = Math.round(l.start * factor);
      ["volume", "arpeggio", "pitch", "duty"].forEach(function (k) {
        l.instrument[k] = stretchEnvelope(l.instrument[k], factor);
      });
    }
    st(out);
    (out.layers || []).forEach(st);
    return out;
  }

  function transposeSfx(sfx, semis) {
    var out = JSON.parse(JSON.stringify(sfx));
    function t(l) { if (S.channelKind(l.channel) !== "noise") l.note = Math.max(12, Math.min(119, l.note + semis)); else l.instrument.noisePeriod = Math.max(0, Math.min(15, l.instrument.noisePeriod - Math.round(semis / 2))); }
    t(out);
    (out.layers || []).forEach(t);
    return out;
  }

  function reverseSfx(sfx) {
    var out = JSON.parse(JSON.stringify(sfx));
    function rv(l) {
      ["volume", "arpeggio", "pitch", "duty"].forEach(function (k) {
        var e = l.instrument[k];
        e.values = e.values.slice().reverse();
        e.loop = -1; e.release = -1;
      });
      if (l.slide) { l.note += l.slide; l.slide = -l.slide; }
    }
    rv(out);
    (out.layers || []).forEach(rv);
    return out;
  }

  var PACKS = {
    platformer: ["jump", "coin", "hurt", "powerup", "death", "select", "oneup", "bounce"],
    shooter: ["shoot", "laser", "explosion", "bomb", "hurt", "powerup", "alarm", "select"],
    rpg: ["select", "menumove", "menuback", "textblip", "hit", "heal", "magic", "levelup"],
    puzzle: ["blip", "select", "pickup", "error", "levelup", "whoosh", "menumove", "coin"]
  };

  function generatePack(kind, seed) {
    var r = rng(seed === undefined ? newSeed() : seed);
    var duty = r.int(0, 3), lift = r.int(-3, 3), snap = 0.8 + r() * 0.4;
    return (PACKS[kind] || PACKS.platformer).map(function (cat) {
      var s = generateSfx(cat, r.int(0, 0x7fffffff));
      s = stretchSfx(s, snap);
      s = transposeSfx(s, lift);
      if (S.channelKind(s.channel) === "pulse" && s.instrument.duty.values.length === 1) s.instrument.duty.values[0] = duty;
      s.name = cat;
      return s;
    });
  }

  root.ChipCompose = {
    MOODS: MOODS,
    MOOD_ORDER: MOOD_ORDER,
    KEY_NAMES: KEY_NAMES,
    SCALES: SCALES,
    METERS: METERS,
    CHIP_OPTIONS: CHIP_OPTIONS,
    SFX_ORDER: SFX_ORDER,
    SFX_LABELS: SFX_LABELS,
    SFX_GROUPS: SFX_GROUPS,
    PACKS: PACKS,
    EFFECTS: EFFECTS,
    EFFECT_KEYS: EFFECT_KEYS,
    DRUM_STYLES: DRUM_STYLES,
    BASS_STYLES: BASS_STYLES,
    defaultSettings: defaultSettings,
    reroll: reroll,
    compose: compose,
    formatTime: formatTime,
    generateSfx: generateSfx,
    mutateSfx: mutateSfx,
    stretchSfx: stretchSfx,
    transposeSfx: transposeSfx,
    reverseSfx: reverseSfx,
    generatePack: generatePack,
    buildSfx: buildSfx,
    SFX_CATEGORIES: SFX_CATEGORIES,
    sfxHelpers: { ramp: ramp, decay: decay, layer: layer, fmPatch: fmPatch },
    rng: rng,
    newSeed: newSeed,

    Tools: Tools,
    totalRows: totalRows,
    getCell: getCell,
    setCell: setCell,
    makeUnique: makeUnique,
    notesOf: notesOf,
    stopsOf: stopsOf,
    clearRange: clearRange,
    writeNote: writeNote,
    deleteNote: deleteNote,
    writeNotes: writeNotes,
    detectKey: detectKey,
    chordsByBar: chordsByBar,
    degreeToMidi: degreeToMidi,
    midiToDegree: midiToDegree
  };
})(typeof window !== "undefined" ? window : globalThis);

