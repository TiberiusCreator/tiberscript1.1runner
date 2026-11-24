(function (root) {
  "use strict";

  var S = root.ChipSynth;
  var C = function () { return root.ChipCompose; };

  function rng(seed) { return C().rng(seed); }
  function newSeed() { return C().newSeed(); }
  function mod(n, m) { return ((n % m) + m) % m; }


  var SCALES = {
    aeolian: [0, 2, 3, 5, 7, 8, 10],
    phrygian: [0, 1, 3, 5, 7, 8, 10],
    harmonic: [0, 2, 3, 5, 7, 8, 11],
    phrygianDom: [0, 1, 4, 5, 7, 8, 10],
    dorian: [0, 2, 3, 5, 7, 9, 10],
    locrian: [0, 1, 3, 5, 6, 8, 10],
    major: [0, 2, 4, 5, 7, 9, 11]
  };

  function degreeToSemi(scale, d) { return 12 * Math.floor(d / 7) + scale[mod(d, 7)]; }


  var STYLES = {
    thrash: {
      label: "Thrash", bpm: [176, 210], scale: "phrygian", key: 4,
      verse: ["xxPxxxPxxPxxP-xx", "xxxxP-xxxxN-xxN-", "xPxPxxPPx.P.xP--", "xxxxxxPPxxxxxxP-"],
      pre: ["P-P-xxxxP-P-xxxx", "P---P---N-N-P---"],
      chorus: ["P-------P-------", "P---P-xxP---P-xx"],
      moves: [1, 3, 5, 6, 7, 8], lines: [1, 2, 3, 4], drums: "skank", chorusDrums: "double", lead: "shred"
    },
    speed: {
      label: "Speed / power metal", bpm: [180, 225], scale: "harmonic", key: 9,
      verse: ["xxxxxxxxPPPPxxxx", "x.xxP.xxx.xxN.NN", "xxxxP-P-xxxxP-P-"],
      pre: ["P-xxP-xxP-xxP-xx", "P---P---P---P---"],
      chorus: ["P-------P-------", "P-xxP-xxP-xxP-xx"],
      moves: [3, 5, 7, 8, 10], lines: [2, 3, 4, 6], drums: "double", chorusDrums: "double", lead: "melodic", major: true
    },
    heavy: {
      label: "Heavy metal (gallop)", bpm: [150, 176], scale: "aeolian", key: 4,
      verse: ["P.xxx.xxx.xxx.xx", "x.xxx.xxP.xxP.xx", "P.xxP.xxx.xxN.NN"],
      pre: ["P-------P---P---", "P.xxP.xxP.xxP.xx"],
      chorus: ["P-------P-------", "P---P---P---P---"],
      moves: [3, 5, 7, 8, 10], lines: [2, 3, 4], drums: "gallop", chorusDrums: "rock", lead: "melodic", twin: true
    },
    doom: {
      label: "Doom", bpm: [60, 78], scale: "phrygian", key: 1,
      verse: ["P-------P---N---", "P-----------P-..", "P-------N-------"],
      pre: ["P---------------", "P-------P-------"],
      chorus: ["P---------------", "P-------P-------"],
      moves: [1, 6, 7, 8], lines: [1, 3, 4], drums: "doom", chorusDrums: "doom", lead: "slow"
    },
    death: {
      label: "Death metal", bpm: [190, 225], scale: "locrian", key: 2,
      verse: ["NNNNNNNNNNNNNNNN", "xxxxPPPPxxxxNNNN", "NNNNxxxxNNNNPPPP"],
      pre: ["P-P-P-P-xxxxxxxx", "PPPPxxxxPPPPxxxx"],
      chorus: ["P-------P-------", "xxxxxxxxP---P---"],
      moves: [1, 3, 6, 7, 8], lines: [1, 2, 3, 4, 5], drums: "blast", chorusDrums: "double", lead: "shred"
    },
    djent: {
      label: "Djent / metalcore", bpm: [120, 150], scale: "phrygian", key: 11,
      verse: ["x..x..x.x..x..x.", "xx.x.xx..x.xx...", "x..x..x...x.P---"],
      pre: ["P---x.x.P---x.x.", "x.x.x.x.P---P---"],
      chorus: ["P-------P-------", "P---P---P---x.x."],
      moves: [1, 5, 7, 8], lines: [1, 3, 4], drums: "breakdown", chorusDrums: "rock", lead: "melodic", lowTune: true
    },
    symphonic: {
      label: "Symphonic metal", bpm: [150, 180], scale: "harmonic", key: 2,
      verse: ["xxxxxxxxPPPPxxxx", "P.xxP.xxx.xxN.NN", "xxxxP-P-xxxxP---"],
      pre: ["P-------P-------", "P---P---P---P---"],
      chorus: ["P-------P-------", "P-xxP-xxP-xxP-xx"],
      moves: [3, 5, 7, 8, 10], lines: [2, 3, 4, 6], drums: "double", chorusDrums: "double", lead: "melodic", orchestra: true, twin: true
    },
    boss: {
      label: "Boss battle", bpm: [168, 200], scale: "harmonic", key: 4,
      verse: ["xxPxxxPxxPxxP-xx", "xxxxxxxxPPPPxxxx", "P.xxx.xxx.xxN.NN"],
      pre: ["P-P-xxxxP-P-xxxx", "PPPPxxxxPPPPxxxx"],
      chorus: ["P-------P-------", "P-xxP-xxP-xxP-xx"],
      moves: [1, 3, 5, 6, 7, 8], lines: [1, 2, 3, 4], drums: "double", chorusDrums: "double", lead: "shred", twin: true, orchestra: true
    }
  };
  STYLES.bossmode = {
    label: "Chip metal: boss mode", bpm: [108, 118], scale: "harmonic", key: 6, chip: true,
    verse: ["xxxxxxxxxxxxxxP-", "xxxxxxP-xxxxxxN-", "xxxxxxxxP-xxP-xx"],
    pre: ["P-P-xxxxP-P-xxxx", "xxxxP---xxxxP---"],
    chorus: ["P-------P-------", "P---P---P-xxP-xx"],
    moves: [4, 4, 3, 8, 10], lines: [1, 2, 3, 4], drums: "double", chorusDrums: "double", lead: "shred", twin: true,
    cells: ["xxxx", "xxxx", "xxP-", "x.xx", "xxxN", "P-xx"], chipArp: true, stops: true, buildIntro: true, interlude: true,
    pedal: 4, fullStop: true
  };
  STYLES.numetal = {
    label: "Chip metal: nu metal", bpm: [176, 186], scale: "aeolian", key: 10, chip: true,
    verse: ["x..x..x.P---x.x.", "x..x..x...x.P---", "xx.x..x.P---P---"],
    pre: ["P---x.x.P---x.x.", "x.x.x.x.P---P---"],
    chorus: ["P-------P-------", "P---P---P---x.x."],
    moves: [3, 5, 8, 10], lines: [2, 3, 4], drums: "halftime", chorusDrums: "rock", lead: "melodic", lowTune: true,
    cells: ["x..x", "..x.", "P---", "x.x.", "xx..", "x...", "P-x."], chipArp: true, stops: true, fullStop: true, buildIntro: true, middle: true
  };
  STYLES.metalchipper = {
    label: "Chip metal: 8-bit heavy fusion", bpm: [104, 116], scale: "aeolian", key: 6, chip: true,
    verse: ["P.xxx.xxx.xxx.xx", "x.xxx.xxP.xxP.xx", "P.xxP.xxx.xxN.NN"],
    pre: ["P-------P---P---", "P.xxP.xxP.xxP.xx"],
    chorus: ["P-------P-------", "P---P---P---P---"],
    moves: [3, 5, 8, 10], lines: [2, 3, 4], drums: "gallop", chorusDrums: "rock", lead: "melodic", twin: true,
    cells: ["x.xx", "P.xx", "xxP.", "N.NN", "x.xx", "P---"], chipArp: true, middle: true, interlude: true, stops: true
  };
  STYLES.rpgquest = {
    label: "Chip metal: RPG adventure", bpm: [144, 154], scale: "dorian", key: 4, chip: true,
    verse: ["P-P-xxxxP-P-xxxx", "P---x.x.P---x.x.", "xxxxP-P-xxxxP-P-"],
    pre: ["P-------P-------", "P---P---P---P---"],
    chorus: ["P-------P-------", "P-xxP-xxP-xxP-xx"],
    moves: [2, 3, 5, 7, 10], lines: [1, 2, 3, 4, 5], drums: "dbeat", chorusDrums: "double", lead: "melodic", twin: true,
    cells: ["P-P-", "P---", "x.x.", "P.P.", "xxxx", "P-xx"], chipArp: true, middle: true, interlude: true
  };
  STYLES.action8 = {
    label: "Chip metal: 8-bit action", bpm: [118, 128], scale: "aeolian", key: 6, chip: true,
    verse: ["xxxxxxxxxxxxxxxx", "xxxxxxxxxxxxP-xx", "x.xxx.xxx.xxP-P-"],
    pre: ["P-xxP-xxP-xxP-xx", "xxxxP---xxxxP---"],
    chorus: ["P-------P-------", "P-xxP-xxP-xxP-xx"],
    moves: [4, 5, 7, 10], lines: [2, 3, 4], drums: "rock", chorusDrums: "dbeat", lead: "shred",
    cells: ["xxxx", "xxxx", "x.xx", "xxP-", "P-xx"], chipArp: true, stops: true
  };
  STYLES.thrash.cells = ["xxxx", "xxP-", "x.xx", "P-xx", "xxN-", "NNxx"];
  STYLES.speed.cells = ["xxxx", "PPPP", "x.xx", "P-P-", "xxP-"];
  STYLES.heavy.cells = ["P.xx", "x.xx", "xxP.", "N.NN", "x.xx"];
  STYLES.doom.cells = ["P---", "P---", "N---", "P-..", "----"];
  STYLES.death.cells = ["NNNN", "xxxx", "PPPP", "NNxx"];
  STYLES.djent.cells = ["x..x", "..x.", "x.x.", "x...", "xx.x", "P---"];
  STYLES.symphonic.cells = ["xxxx", "PPPP", "P.xx", "x.xx", "P-P-"];
  STYLES.boss.cells = ["xxxx", "xxP-", "PPPP", "x.xx", "P-xx"];
  STYLES.godslayer = {
    label: "Godslayer: the true final boss", bpm: [148, 162], scale: "harmonic", key: 2, chip: true,
    verse: ["xxPxxxPxxPxxP-xx", "P-xxP-xxPPPPxxxx", "xxxxxxxxP-P-P-N-"],
    pre: ["P---P---PPPPPPPP", "P-P-P-P-xxxxxxxx"],
    chorus: ["P-------P-------", "P---P---P-xxP-xx"],
    moves: [1, 3, 5, 7, 8], lines: [1, 2, 3, 4, 5], drums: "double", chorusDrums: "blast", lead: "shred", twin: true, orchestra: true,
    cells: ["xxxx", "PPPP", "xxP-", "P-xx", "NNxx", "x.xx"], chipArp: true, stops: true, fullStop: true, buildIntro: true, middle: true, interlude: true, ascend: 2
  };
  STYLES.powerhero = {
    label: "Chip metal: power anthem", bpm: [176, 190], scale: "major", key: 4, chip: true,
    verse: ["P-xxP-xxP-xxP-xx", "xxxxP---xxxxP---", "P.xxP.xxP-P-P-P-"],
    pre: ["P-------P-------", "P---P---PPPPPPPP"],
    chorus: ["P-------P-------", "P---P---P---P---"],
    moves: [2, 4, 5, 7, 9], lines: [1, 2, 3, 4, 5], drums: "double", chorusDrums: "double", lead: "melodic", twin: true,
    cells: ["P-xx", "xxxx", "P.xx", "P-P-", "xxP-"], chipArp: true, middle: true, interlude: true, stops: true, ascend: 1
  };
  STYLES.darkcastle = {
    label: "Chip metal: dark castle", bpm: [132, 144], scale: "phrygianDom", key: 4, chip: true,
    verse: ["P.xxP.xxx.xxN.NN", "x.xxx.xxP.xxP.xx", "P-------x.xxN-N-"],
    pre: ["P---P---P---P---", "N-N-N-N-P-------"],
    chorus: ["P-------P-------", "P---P---P-xxP-xx"],
    moves: [1, 4, 5, 8], lines: [1, 2, 3, 4], drums: "gallop", chorusDrums: "double", lead: "shred", orchestra: true,
    cells: ["P.xx", "x.xx", "N.NN", "P---", "N-N-"], chipArp: true, stops: true, buildIntro: true, middle: true
  };
  STYLES.speedrun = {
    label: "Chip metal: speedrun", bpm: [196, 212], scale: "aeolian", key: 9, chip: true,
    verse: ["xxxxxxxxxxxxP-P-", "xxP-xxP-xxP-xxxx", "xxxxP-xxxxxxN-N-"],
    pre: ["PPPPxxxxPPPPxxxx", "P-P-P-P-P-P-P-P-"],
    chorus: ["P-------P-------", "P-xxP-xxP-xxP-xx"],
    moves: [3, 5, 7, 8, 10], lines: [2, 3, 4, 5], drums: "skank", chorusDrums: "double", lead: "shred",
    cells: ["xxxx", "xxP-", "P-xx", "PPPP"], chipArp: true, stops: true, interlude: true
  };
  var STYLE_ORDER = ["thrash", "speed", "heavy", "doom", "death", "djent", "symphonic", "boss", "bossmode", "godslayer", "numetal", "metalchipper", "rpgquest", "action8", "powerhero", "darkcastle", "speedrun"];

  var PROGRESSIONS = {
    minor: [[0, 8, 10, 0], [0, 8, 3, 10], [0, 5, 8, 7], [0, 10, 8, 7], [0, 3, 10, 5], [8, 10, 0, 0]],
    major: [[0, 7, 9, 5], [9, 5, 0, 7], [0, 5, 7, 7]],
    dark: [[0, 1, 0, 6], [0, 1, 8, 7], [0, 6, 5, 1], [0, 8, 1, 0]]
  };


  var SYSTEMS = {
    nes: { label: "NES (2A03)", expansions: [], base: true },
    epsm: { label: "NES + EPSM FM (FamiStudio)", expansions: ["epsm"], base: true },
    genesis: { label: "Sega Genesis (YM2612 + PSG)", expansions: ["ym2612", "sn76489"], base: false },
    snes: { label: "Super Nintendo (samples, echo)", expansions: ["snes"], base: false },
    pce: { label: "PC Engine", expansions: ["pce"], base: false },
    gb: { label: "Game Boy", expansions: ["gb"], base: false },
    amiga: { label: "Amiga (MOD style)", expansions: ["amiga"], base: false },
    hybrid: { label: "Hybrid: NES + Genesis + SNES", expansions: ["ym2612", "snes"], base: true }
  };
  var SYSTEM_ORDER = ["genesis", "snes", "epsm", "hybrid", "nes", "pce", "gb", "amiga"];
  var ERAS = {
    "8": { label: "8-bit only", systems: ["nes", "gb"] },
    hybrid: { label: "8 + 16-bit hybrid", systems: ["hybrid", "epsm"] },
    "16": { label: "16-bit only", systems: ["genesis", "snes", "pce", "amiga"] }
  };
  function eraOf(system) { for (var k in ERAS) if (ERAS[k].systems.indexOf(system) >= 0) return k; return "16"; }


  function defaultSettings() {
    return {
      style: "thrash", system: "genesis", key: -1, bpm: 0, seconds: 90, loopable: false, tone: "clean",
      twin: "auto", solo: true, breakdown: "auto", orchestra: "auto", doubleTrack: true,
      seeds: { form: newSeed(), riffs: newSeed(), lead: newSeed(), drums: newSeed(), bass: newSeed() }
    };
  }

  function reroll(settings, part) {
    var s = JSON.parse(JSON.stringify(settings));
    if (part === "all") s.seeds = defaultSettings().seeds;
    else s.seeds[part] = newSeed();
    return s;
  }


  function riffBar(r, template, style, scale, prevMoves) {
    var ev = [];
    var cur = null;
    var moveIdx = 0;
    var moves = prevMoves || [0, r.pick(style.moves), r.pick(style.moves), 0];
    for (var i = 0; i < 16; i++) {
      var ch = template.charAt(i);
      if (ch === "-") { if (cur) cur.len++; continue; }
      if (ch === ".") { cur = null; continue; }
      var e = { step: i, len: 1, kind: ch, semi: 0 };
      if (ch === "P") {
        e.semi = moves[moveIdx % moves.length];
        moveIdx++;
      } else if (ch === "N") {
        var d = r.pick(style.lines);
        e.semi = degreeToSemi(scale, d);
      }
      ev.push(e);
      cur = e;
    }
    return { events: ev, moves: moves };
  }

  function cellTemplate(r, style) {
    var cells = style.cells || ["xxxx"], t = "";
    for (var i = 0; i < 4; i++) {
      var c = r.pick(cells);
      if (i === 0 && c.charAt(0) !== "x" && c.charAt(0) !== "P") c = "x" + c.slice(1);
      t += c;
    }
    return t.replace(/^-/, "x");
  }
  function makeRiff(r, templates, style, scale) {
    if (style.cells && r.chance(0.65)) templates = [cellTemplate(r, style), cellTemplate(r, style), r.pick(templates)];
    var t1 = r.pick(templates), t2 = r.chance(0.6) ? t1 : r.pick(templates);
    var a = riffBar(r, t1, style, scale);
    var answerMoves = a.moves.slice();
    answerMoves[answerMoves.length - 1] = r.pick(style.moves);
    var b = riffBar(r, t2, style, scale, answerMoves);
    return [a.events, b.events];
  }

  function progressionBars(r, prog, template) {
    return prog.map(function (rootSemi) {
      var ev = [], cur = null;
      for (var i = 0; i < 16; i++) {
        var ch = template.charAt(i);
        if (ch === "-") { if (cur) cur.len++; continue; }
        if (ch === ".") { cur = null; continue; }
        cur = { step: i, len: 1, kind: ch === "N" ? "P" : ch, semi: ch === "x" ? rootSemi : rootSemi };
        if (ch === "x") cur.kind = "x";
        ev.push(cur);
      }
      return ev;
    });
  }


  var BEATS = {
    skank:   { kick: "k.k.k.k.k.k.k.k.", snare: ".s.s.s.s.s.s.s.s", hat: "h.h.h.h.h.h.h.h." },
    double:  { kick: "kkkkkkkkkkkkkkkk", snare: "....s.......s...", hat: "h.h.h.h.h.h.h.h." },
    gallop:  { kick: "k.kkk.kkk.kkk.kk", snare: "....s.......s...", hat: "h.h.h.h.h.h.h.h." },
    rock:    { kick: "k.....k.k.......", snare: "....s.......s...", hat: "h.h.h.h.h.h.h.h." },
    blast:   { kick: "k.k.k.k.k.k.k.k.", snare: ".s.s.s.s.s.s.s.s", hat: "h.h.h.h.h.h.h.h." },
    breakdown: { kick: "k..k..k.k..k..k.", snare: "........s.......", hat: "h...h...h...h..." },
    doom:    { kick: "k.......k.......", snare: "........s.......", hat: "................" },
    halftime: { kick: "k..k......k..k..", snare: "........s.......", hat: "h.h.h.h.h.h.h.h." },
    drive:   { kick: "k.......k.k.....", snare: "....s.......s...", hat: "hhhhhhhhhhhhhhhh" },
    dbeat:   { kick: "k.k...k.k.k...k.", snare: "....s.......s...", hat: "h.h.h.h.h.h.h.h." }
  };

  function drumBar(style, opts) {
    opts = opts || {};
    var b = BEATS[style] || BEATS.rock;
    var out = [];
    for (var i = 0; i < 16; i++) {
      if (b.kick.charAt(i) === "k") out.push({ step: i, piece: "kick" });
      if (b.snare.charAt(i) === "s") out.push({ step: i, piece: "snare" });
      var hc = b.hat.charAt(i);
      if (hc === "h") out.push({ step: i, piece: opts.ride ? "ride" : "hat" });
    }
    if (style === "blast" && opts.variant) {
      out = out.filter(function (e) { return e.piece !== "kick" || e.step % 4 === 0; });
    }
    var feel = opts.feel || {};
    if (feel.hats === "sixteenths" && style !== "doom" && style !== "breakdown") {
      for (var h2 = 1; h2 < 16; h2 += 2) out.push({ step: h2, piece: opts.ride ? "ride" : "hat" });
    } else if (feel.hats === "quarters") {
      out = out.filter(function (e) { return (e.piece !== "hat" && e.piece !== "ride") || e.step % 4 === 0; });
      if (opts.ride) out.forEach(function (e) { if (e.piece === "ride") e.piece = "bell"; });
    }
    if (feel.kick && (style === "rock" || style === "dbeat")) out.push({ step: feel.kick, piece: "kick" });
    if (opts.crash) out.push({ step: 0, piece: "crash" });
    if (opts.china) out.push({ step: 8, piece: "china" });
    if (opts.fill) {
      out = out.filter(function (e) { return e.step < (feel.fill === "long" ? 8 : 10) || e.piece === "kick"; });
      var fills = {
        toms: [["tom1", 10], ["tom1", 11], ["tom2", 12], ["tom2", 13], ["tom3", 14], ["snare", 15]],
        snare: [["snare", 10], ["snare", 11], ["snare", 12], ["snare", 13], ["snare", 14], ["snare", 15]],
        mixed: [["snare", 10], ["tom1", 11], ["snare", 12], ["tom2", 13], ["kick", 14], ["tom3", 14], ["snare", 15]],
        long: [["tom1", 8], ["tom1", 9], ["tom2", 10], ["tom2", 11], ["tom3", 12], ["tom3", 13], ["snare", 14], ["snare", 15]]
      };
      (fills[feel.fill] || fills.toms).forEach(function (f) { out.push({ step: f[1], piece: f[0] }); });
    }
    return out;
  }


  var LEAD_RHYTHMS = [
    [[0, 4], [4, 2], [6, 2], [8, 6], [14, 2]],
    [[0, 6], [6, 2], [8, 8]],
    [[0, 2], [2, 2], [4, 4], [8, 4], [12, 4]],
    [[0, 3], [3, 3], [6, 2], [8, 8]],
    [[0, 8], [8, 4], [12, 4]]
  ];

  function chordTonesSemi(rootSemi, scale) {
    var best = 0;
    for (var d = 0; d < 7; d++) if (mod(scale[d] - rootSemi, 12) === 0) best = d;
    return [degreeToSemi(scale, best), degreeToSemi(scale, best + 2), degreeToSemi(scale, best + 4)];
  }

  function nearestScale(semi, scale) {
    var best = semi, bd = 99;
    for (var o = -1; o <= 2; o++) for (var d = 0; d < 7; d++) {
      var v = scale[d] + 12 * o;
      var dd = Math.abs(v - semi);
      if (dd < bd) { bd = dd; best = v; }
    }
    return best;
  }

  function newRhythm(r) {
    var out = [], at = 0, lens = [2, 2, 4, 4, 1, 3, 6, 8, 2];
    while (at < 16) {
      var l = Math.min(16 - at, r.pick(lens));
      if (at + l > 16) l = 16 - at;
      out.push([at, l]);
      at += l;
    }
    return out;
  }
  function melodyBars(r, prog, scale, range) {
    var motifA = r.chance(0.5) ? newRhythm(r) : r.pick(LEAD_RHYTHMS), motifB = r.chance(0.5) ? newRhythm(r) : r.pick(LEAD_RHYTHMS);
    var bars = [];
    var prev = 7;
    for (var b = 0; b < prog.length; b++) {
      var rh = b % 2 === 0 ? motifA : motifB;
      var tones = chordTonesSemi(prog[b], scale);
      var ev = [];
      rh.forEach(function (x, k) {
        var target;
        if (k === 0) target = tones[r.int(0, 2)] + 12;
        else target = prev + (r.chance(0.7) ? r.pick([-2, -1, 1, 2]) : r.pick([-5, -3, 3, 4]));
        target = nearestScale(Math.max(range[0], Math.min(range[1], target)), scale);
        if (b === prog.length - 1 && k === rh.length - 1) target = 12;
        ev.push({ step: x[0], len: x[1], semi: target });
        prev = target;
      });
      bars.push(ev);
    }
    return bars;
  }

  function soloBars(r, prog, scale, style) {
    var bars = [];
    for (var b = 0; b < prog.length; b++) {
      var tones = chordTonesSemi(prog[b], scale);
      var ev = [];
      var kind = b === prog.length - 1 ? "squeal" : r.pick(["run", "run", "sweep", "bend", "pedal"]);
      if (kind === "run") {
        var start = tones[0] + 12, dir = r.chance(0.5) ? 1 : -1, d0 = 0;
        for (var d = 0; d < 7; d++) if (mod(scale[d] - mod(start, 12), 12) === 0) d0 = d;
        for (var i = 0; i < 16; i++) ev.push({ step: i, len: 1, semi: degreeToSemi(scale, d0 + (dir > 0 ? i : 14 - i)) + 12 * Math.floor(start / 12) - 12 * Math.floor(scale[d0] / 12) });
      } else if (kind === "sweep") {
        var arp = [tones[0], tones[1], tones[2], tones[0] + 12, tones[1] + 12, tones[2] + 12, tones[0] + 24, tones[2] + 12];
        for (var j = 0; j < 16; j++) ev.push({ step: j, len: 1, semi: arp[j < 8 ? j : 15 - j] + 12 });
      } else if (kind === "bend") {
        var t = tones[2] + 12;
        ev.push({ step: 0, len: 6, semi: t - 2, slide: t });
        ev.push({ step: 6, len: 2, semi: t });
        ev.push({ step: 8, len: 8, semi: tones[0] + 24, vib: true });
      } else if (kind === "pedal") {
        var hi = tones[0] + 24;
        for (var k = 0; k < 16; k++) ev.push({ step: k, len: 1, semi: k % 2 === 0 ? hi : nearestScale(hi - 2 - (k >> 1), scale) });
      } else {
        ev.push({ step: 0, len: 4, semi: tones[0] + 24 });
        ev.push({ step: 4, len: 12, semi: tones[0] + 31, squeal: true, vib: true });
      }
      bars.push(ev);
    }
    return bars;
  }


  function planForm(r, bars, loopable, st, style) {
    var big = bars >= 36;
    var V = big ? 8 : 4, CH = big ? 8 : 4, P = big ? 4 : 2, E = bars >= 20 ? 4 : 2;
    var sty = STYLES[style] || {};
    var form = [];
    if (!loopable) form.push(["intro", E]);
    var solo = st.solo !== false;
    var breakdown = st.breakdown === true || (st.breakdown === "auto" && (style === "djent" || style === "death" || style === "thrash" || style === "boss" || (sty.chip && r.chance(0.5))));
    var total = function () { return form.reduce(function (a, s) { return a + s[1]; }, 0) + (loopable ? 0 : E); };
    var fits = function (n) { return bars >= total() + n; };
    var add = function (list) { list.forEach(function (x) { form.push(x); }); };
    var len = function (list) { return list.reduce(function (a, x) { return a + x[1]; }, 0); };
    form.push(["verse", V]);
    if (bars >= 20 && r.chance(0.8)) form.push(["pre", P]);
    form.push(["chorus", CH]);
    var turns = [];
    if (r.chance(0.8)) turns.push([["verse", V], ["chorus", CH]]);
    if (sty.middle ? r.chance(0.85) : r.chance(0.2)) turns.push([["middle", big ? 8 : 4]]);
    if (sty.interlude ? r.chance(0.85) : r.chance(0.15)) turns.push([["interlude", 4]]);
    if (solo) turns.push([["solo", 8]]);
    if (breakdown) turns.push([["breakdown", 4]]);
    for (var i = turns.length - 1; i > 0; i--) { var j = r.int(0, i); var t = turns[i]; turns[i] = turns[j]; turns[j] = t; }
    turns.sort(function (x, y) { return (x[0][0] === "verse" ? 0 : 1) - (y[0][0] === "verse" ? 0 : 1); });
    var keep = sty.fullStop ? 2 : 0;
    turns.forEach(function (turn) { if (fits(len(turn) + CH + keep)) add(turn); });
    if (sty.fullStop ? fits(2 + CH) : ((sty.stops ? r.chance(0.35) : r.chance(0.1)) && fits(2 + P + CH))) form.push(["stop", 2]);
    if (fits(P + CH) && r.chance(0.6)) form.push(["pre", P]);
    if (fits(CH)) form.push(["chorus", CH]);
    var fillers = [[["chorus", CH]], [["verse", V], ["chorus", CH]], [["pre", P], ["chorus", CH]], [["interlude", 4], ["chorus", CH]], [["breakdown", 4], ["chorus", CH]]];
    var last = -1;
    while (fits(CH + 2) && form.length < 40) {
      var k = r.int(0, fillers.length - 1);
      if (k === last) k = (k + 1) % fillers.length;
      if (!fits(len(fillers[k]))) { if (fits(CH)) form.push(["chorus", CH]); break; }
      add(fillers[k]);
      last = k;
    }
    if (!loopable) form.push(["outro", E]);
    return form;
  }

  var FM_CARRIERS = [[3], [3], [3], [3], [1, 3], [1, 2, 3], [1, 2, 3], [0, 1, 2, 3]];
  function tameFm(fm, fb, soften) {
    if (!fm) return fm;
    var out = JSON.parse(JSON.stringify(fm)), carriers = FM_CARRIERS[out.alg || 0] || [3];
    out.fb = Math.min(out.fb || 0, fb);
    (out.ops || []).forEach(function (o, i) { if (carriers.indexOf(i) < 0) o.tl = Math.min(127, (o.tl || 0) + soften); });
    return out;
  }
  var CLEAN_FM = { chug: ["MutedGuitar (Aladdin)", 3, 0], power: ["Overdrive (Thunder Force IV)", 3, 2], note: ["Square (Ported from DMX)", 2, 0], bass: ["FingerBass (Sonic)", 2, 4], lead: ["Lead4Chif (Sonic)", 3, 0], twin: ["Lead5Char (Nineko)", 3, 0], orch: ["StringEssemble 1", 2, 0] };
  var CLEAN_MIX = { rhythmL: 0.62, rhythmR: 0.62, bass: 0.6, dac: 0.75, kick: 0.8, lead: 1.15, fmlead: 1.1, twin: 1 };
  var CLEAN_MIX_SAMPLES = { rhythmL: 1.2, rhythmR: 1.2, bass: 0.55, lead: 1.5, twin: 1.3, kick: 0.9, snare: 1.5, cym: 1.3, drums: 0.9, orch: 1.2 };
  var CLEAN_UP = { genesis: 1, epsm: 1, hybrid: 1, snes: 1, amiga: 1 };

  function systemInstruments(system, song, st, styleId) {
    var I = S.makeInstrument, idx = {};
    var clean = !st || st.tone !== "crunch";
    function add(role, inst) { song.instruments.push(inst); idx[role] = song.instruments.length - 1; }
    function fm(name, patch, color, extra, role) {
      var c = clean && role && CLEAN_FM[role];
      var p = root.ChipFM && root.ChipFM.find(c ? c[0] : patch);
      if (!p && c) p = root.ChipFM && root.ChipFM.find(patch);
      var inst = I(name, Object.assign({ type: "opn", color: color, volume: [15] }, extra || {}));
      if (p) inst.fm = c ? tameFm(p.fm, c[1], c[2]) : JSON.parse(JSON.stringify(p.fm));
      return inst;
    }
    function smp(name, lib, root2, color, extra) {
      var inst = I(name, Object.assign({ type: "sample", color: color, volume: [15] }, extra || {}));
      inst.lib = lib;
      inst.root = root2;
      return inst;
    }
    function kit(name, color) {
      var inst = I(name, { type: "sample", color: color, volume: [15] });
      inst.map = root.ChipSamples ? root.ChipSamples.kitMap() : {};
      inst.snes = { adsr: true, ar: 15, dr: 7, sl: 7, sr: 0, echo: false };
      return inst;
    }
    var lowTune = STYLES[styleId] && STYLES[styleId].lowTune;
    switch (system) {
      case "nes":
        add("lead", I("lead", { color: "#78DC8C", volume: [15, 15, 14, 14, 13, 13, 12], volumeLoop: 6, duty: [0], vibratoDepth: 5, vibratoSpeed: 6 }));
        add("chug", I("chug", { color: "#FF8080", volume: [15, 12, 8, 4, 2, 0], duty: [0] }));
        add("note", I("riff note", { color: "#EA580C", volume: [15, 13, 11, 9, 8, 7, 6], volumeLoop: 6, volumeRelease: 6, duty: [0] }));
        add("power", I("power", { color: "#FFB050", volume: [15, 14, 13, 12, 11, 10, 9, 8], volumeLoop: 7, volumeRelease: 7, duty: [2] }));
        add("bass", I("bass", { color: "#5AA0FF", volume: [15, 15, 0], volumeLoop: 1, volumeRelease: 2 }));
        add("kick", I("kick", { color: "#FF8080", volume: [15, 12, 8, 4, 1, 0], arpeggio: [0, -4, -8, -12], noisePeriod: 11 }));
        add("snare", I("snare", { color: "#F9A8D4", volume: [15, 12, 9, 6, 4, 2, 1, 0], noisePeriod: 5 }));
        add("hat", I("hat", { color: "#7A8298", volume: [8, 4, 1, 0], noisePeriod: 0 }));
        add("crash", I("crash", { color: "#FFE066", volume: [13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 3, 2, 2, 1, 1, 0], noisePeriod: 2 }));
        add("dpcm", I("dpcm drums", { type: "dpcm", color: "#A78BFA" }));
        song.samples = S.kitSamples();
        break;
      case "epsm":
        add("chug", fm("palm mute", "Palm Mute", "#F97316", null, "chug"));
        add("power", fm("power chord", "Power Chord", "#FB923C", null, "power"));
        add("note", fm("djent note", "Djent Chug", "#EA580C", null, "note"));
        add("bass", fm("chug bass", "Chug Bass", "#5AA0FF", null, "bass"));
        add("lead", fm("shred lead", "Shred Lead", "#78DC8C", null, "lead"));
        add("twin", fm("twin lead", "Shred Lead", "#34D399", null, "twin"));
        add("orch", fm("strings", "StringEssemble 1", "#C084FC", null, "orch"));
        add("arp", I("sparkle", { color: "#FDE68A", volume: [10, 8, 6, 4, 2, 0], duty: [1] }));
        add("drum", I("rhythm", { color: "#FF8080", volume: [15] }));
        add("hat", I("hat", { color: "#7A8298", volume: [8, 4, 1, 0], noisePeriod: 0 }));
        break;
      case "genesis":
        add("chug", fm("palm mute", "Palm Mute", "#F97316", null, "chug"));
        add("power", fm("power chord", "Power Chord", "#FB923C", null, "power"));
        add("note", fm("djent note", "Djent Chug", "#EA580C", null, "note"));
        add("bass", fm("chug bass", "Chug Bass", "#5AA0FF", null, "bass"));
        add("lead", fm("shred lead", "Shred Lead", "#78DC8C", null, "lead"));
        add("twin", fm("twin lead", "Shred Lead", "#34D399", null, "twin"));
        add("orch", I("psg pad", { color: "#C084FC", volume: [4, 6, 8, 9, 10, 10, 9, 8], volumeLoop: 7, volumeRelease: 7, vibratoDepth: 3, vibratoSpeed: 5 }));
        add("kit", kit("dac kit", "#FF8080"));
        add("hat", I("psg hat", { color: "#7A8298", volume: [9, 5, 2, 0] }));
        add("crash", I("psg crash", { color: "#FFE066", volume: [12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 2, 1, 1, 0] }));
        add("arp", I("psg arp", { color: "#FDE68A", volume: [9, 7, 5, 3, 1, 0] }));
        break;
      case "snes":
      case "amiga":
        add("chug", smp("chug", clean ? "guitar_clean" : "guitar_chug", 40, "#F97316", clean ? { volume: [15, 12, 9, 6, 3, 0] } : null));
        add("power", smp("power chord", clean ? "guitar_clean" : "guitar_power", 40, "#FB923C", { volume: [15, 15, 14, 14, 13, 13, 12, 12], volumeLoop: 7, volumeRelease: 7 }));
        add("note", smp("octave", clean ? "guitar_clean" : "guitar_octave", 40, "#EA580C"));
        add("bass", smp("bass", clean ? "bass_finger" : "bass_pick", 28, "#5AA0FF"));
        add("lead", smp("lead", clean ? "synth_lead" : "guitar_lead", clean ? 60 : 52, "#78DC8C", { vibratoDepth: 4, vibratoSpeed: 6 }));
        add("twin", smp("twin lead", clean ? "synth_lead" : "guitar_lead", clean ? 60 : 52, "#34D399", { vibratoDepth: 4, vibratoSpeed: 6 }));
        add("orch", smp(styleId === "symphonic" ? "choir" : "strings", styleId === "symphonic" ? "choir" : "strings", 60, "#C084FC", { volume: [8, 11, 13, 14, 14, 13, 12], volumeLoop: 6, volumeRelease: 6 }));
        add("kit", kit("kit", "#FF8080"));
        if (system === "snes") {
          song.instruments[idx.lead].snes = { adsr: true, ar: 15, dr: 7, sl: 7, sr: 0, echo: true };
          song.instruments[idx.twin].snes = { adsr: true, ar: 15, dr: 7, sl: 7, sr: 0, echo: true };
          song.instruments[idx.orch].snes = { adsr: true, ar: 10, dr: 7, sl: 7, sr: 0, echo: true };
          song.snesEcho = { on: true, delay: 5, feedback: 60, volL: 36, volR: 36, fir: [127, 0, 0, 0, 0, 0, 0, 0] };
        }
        break;
      case "pce":
        add("chug", I("chug", { type: "wave", color: "#F97316", volume: [15, 11, 7, 3, 0] }));
        add("note", I("riff note", { type: "wave", color: "#EA580C", volume: [15, 14, 13, 12, 11], volumeLoop: 4, volumeRelease: 4 }));
        add("power", I("power", { type: "wave", color: "#FB923C", volume: [15, 15, 14, 13, 12, 11], volumeLoop: 5, volumeRelease: 5 }));
        add("lead", I("lead", { type: "wave", color: "#78DC8C", volume: [15, 15, 14, 14, 13], volumeLoop: 4, vibratoDepth: 5, vibratoSpeed: 6 }));
        add("bass", I("bass", { type: "wave", color: "#5AA0FF", volume: [15] }));
        add("kit", kit("dda kit", "#FF8080"));
        add("hat", I("noise hat", { color: "#7A8298", volume: [11, 6, 2, 0], noiseMode: 1 }));
        var dist = [], lead = [], bassW = [];
        for (var w = 0; w < 32; w++) {
          var saw = w / 31 * 2 - 1;
          dist.push(Math.round((Math.tanh(saw * 2.2) / Math.tanh(2.2) + 1) * 15.5));
          lead.push(Math.round((Math.sin(w / 32 * Math.PI * 2) * 0.7 + (w < 16 ? 0.3 : -0.3) + 1) * 15.5 / 1.3));
          bassW.push(Math.round((w < 16 ? w / 15 : (31 - w) / 15) * 31));
        }
        [idx.chug, idx.power, idx.note].forEach(function (k) { song.instruments[k].wave = S.makeEnvelope(dist); });
        song.instruments[idx.lead].wave = S.makeEnvelope(lead.map(function (v) { return Math.max(0, Math.min(31, v)); }));
        song.instruments[idx.bass].wave = S.makeEnvelope(bassW);
        break;
      case "gb":
        add("lead", I("lead", { color: "#78DC8C", volume: [15, 15, 14, 14, 13], volumeLoop: 4, duty: [1], vibratoDepth: 5, vibratoSpeed: 6 }));
        add("chug", I("chug", { color: "#FF8080", volume: [15, 11, 7, 3, 0], duty: [0] }));
        add("note", I("riff note", { color: "#EA580C", volume: [15, 13, 11, 10, 9], volumeLoop: 4, volumeRelease: 4, duty: [0] }));
        add("power", I("power", { color: "#FFB050", volume: [14, 13, 12, 12, 11], volumeLoop: 4, duty: [2] }));
        add("bass", I("bass", { type: "wave", color: "#5AA0FF", volume: [15] }));
        add("kick", I("kick", { color: "#FF8080", volume: [15, 11, 6, 2, 0], arpeggio: [0, -6, -12, -18] }));
        add("snare", I("snare", { color: "#F9A8D4", volume: [14, 11, 8, 5, 3, 1, 0] }));
        add("hat", I("hat", { color: "#7A8298", volume: [7, 3, 0], noiseMode: 1 }));
        var saw2 = [];
        for (var q = 0; q < 32; q++) saw2.push(Math.round(q / 31 * 31));
        song.instruments[idx.bass].wave = S.makeEnvelope(saw2);
        break;
      case "hybrid":
        add("chug", fm("palm mute", "Palm Mute", "#F97316", null, "chug"));
        add("power", fm("power chord", "Power Chord", "#FB923C", null, "power"));
        add("note", fm("djent note", "Djent Chug", "#EA580C", null, "note"));
        add("bass", fm("chug bass", "Chug Bass", "#5AA0FF", null, "bass"));
        add("fmlead", fm("shred lead", "Shred Lead", "#34D399", null, "lead"));
        add("twin", fm("twin lead", "Shred Lead", "#2DD4BF", null, "twin"));
        add("lead", I("pulse lead", { color: "#78DC8C", volume: [15, 15, 14, 14, 13, 13, 12], volumeLoop: 6, duty: [0], vibratoDepth: 5, vibratoSpeed: 6 }));
        add("arp", I("sparkle", { color: "#FDE68A", volume: [10, 8, 6, 4, 2, 0], duty: [1] }));
        add("tri", I("sub", { color: "#5AA0FF", volume: [15, 15, 0], volumeLoop: 1, volumeRelease: 2 }));
        add("orch", smp("choir", "choir", 60, "#C084FC", { volume: [8, 11, 13, 14, 14, 13, 12], volumeLoop: 6, volumeRelease: 6 }));
        song.instruments[idx.orch].snes = { adsr: true, ar: 10, dr: 7, sl: 7, sr: 0, echo: true };
        add("kit", kit("snes kit", "#FF8080"));
        add("hit", smp("orch hit", "orch_hit", 60, "#F472B6"));
        add("hat", I("hat", { color: "#7A8298", volume: [8, 4, 1, 0], noisePeriod: 0 }));
        song.snesEcho = { on: true, delay: 4, feedback: 50, volL: 30, volR: 30, fir: [127, 0, 0, 0, 0, 0, 0, 0] };
        break;
    }
    return idx;
  }

  var ROLES = {
    nes: { lead: "pulse1", rhythm: "pulse2", bass: "triangle", noise: "noise", dpcm: "dpcm" },
    epsm: { rhythmL: "epfm1", rhythmR: "epfm2", bass: "epfm3", lead: "epfm4", twin: "epfm5", orch: "epfm6", arp: "pulse1", arp2: "pulse2", sub: "triangle", hat: "noise", kick: "eprh1", snare: "eprh2", crash: "eprh3", hihat: "eprh4", tom: "eprh5" },
    genesis: { rhythmL: "ym1", rhythmR: "ym2", bass: "ym3", lead: "ym4", twin: "ym5", dac: "ym6", arp: "psg1", orchPsg: "psg2", hat: "psgn" },
    snes: { rhythmL: "snes1", rhythmR: "snes2", bass: "snes3", lead: "snes4", twin: "snes5", cym: "snes6", kick: "snes7", snare: "snes8" },
    amiga: { drums: "ami1", rhythmL: "ami2", bass: "ami3", lead: "ami4" },
    pce: { rhythmL: "pce1", rhythmR: "pce2", bass: "pce3", lead: "pce4", hat: "pce5", dda: "pce6" },
    gb: { lead: "gbp1", rhythm: "gbp2", bass: "gbw", noise: "gbn" },
    hybrid: { rhythmL: "ym1", rhythmR: "ym2", bass: "ym3", fmlead: "ym4", twin: "ym5", lead: "pulse1", arp: "pulse2", sub: "triangle", hat: "noise", orch: "snes4", cym: "snes6", kick: "snes7", snare: "snes8", hit: "snes5" }
  };

  var MIX = {
    genesis: { rhythmL: 1, rhythmR: 1, bass: 0.45, lead: 1.5, twin: 1.13, dac: 0.75, arp: 4, orchPsg: 3, hat: 3.6 },
    snes: { rhythmL: 1, rhythmR: 1, bass: 0.49, lead: 0.86, twin: 0.64, cym: 1.19, kick: 0.6, snare: 1.4, orch: 2.65 },
    epsm: { arp: 2.25, arp2: 2, sub: 0.6, hat: 1.5, rhythmL: 1, rhythmR: 1, bass: 0.56, lead: 0.8, twin: 0.85, orch: 0.51, kick: 0.75, snare: 1, crash: 0.87, hihat: 0.85, tom: 0.58 },
    hybrid: { lead: 2.4, arp: 2.3, sub: 0.69, hat: 2.66, rhythmL: 1, rhythmR: 1, bass: 0.45, fmlead: 0.83, twin: 1.13, orch: 0.68, hit: 1.45, cym: 1.39, kick: 0.66, snare: 1.8 },
    nes: { lead: 1.48, rhythm: 1, bass: 0.55, noise: 1.33, dpcm: 1.72 },
    pce: { rhythmL: 1, rhythmR: 1, bass: 0.26, lead: 0.79, hat: 1.22, dda: 0.61 },
    gb: { lead: 1.13, rhythm: 1, bass: 0.67, noise: 1 },
    amiga: { drums: 1.04, rhythmL: 1, bass: 0.66, lead: 0.91 }
  };

  function compose(settings) {
    var st = settings || defaultSettings();
    var styleId = STYLES[st.style] ? st.style : "thrash";
    var style = STYLES[styleId];
    var system = SYSTEMS[st.system] ? st.system : "genesis";
    var scale = SCALES[style.scale];
    var rForm = rng(st.seeds.form), rRiff = rng(st.seeds.riffs), rLead = rng(st.seeds.lead), rDrum = rng(st.seeds.drums), rBass = rng(st.seeds.bass);

    var key = st.key >= 0 ? st.key : style.key;
    var bpm = st.bpm > 0 ? st.bpm : rForm.int(style.bpm[0], style.bpm[1]);
    var fpr = 900 / bpm;
    var fLo = Math.max(2, Math.floor(fpr)), frac = fpr - fLo;
    var groove = null;
    if (frac > 0.2 && frac < 0.8) groove = frac < 0.4 ? [fLo + 1, fLo, fLo, fLo] : (frac < 0.6 ? [fLo + 1, fLo] : [fLo + 1, fLo + 1, fLo + 1, fLo]);
    var fprUsed = groove ? groove.reduce(function (a, b) { return a + b; }, 0) / groove.length : Math.round(fpr);
    var realBpm = 900 / fprUsed;
    var secPerBar = 16 * fprUsed / 60;
    var targetBars = Math.max(8, Math.round((st.seconds || 90) / secPerBar));

    var rootNote = 40 + mod(key - 4, 12);
    if (rootNote > 44) rootNote -= 12;
    if (style.lowTune && rootNote > 38) rootNote -= 12;
    if (rootNote < 28) rootNote += 12;

    var sys = SYSTEMS[system];
    var song = S.makeSong({
      name: styleId, patternRows: 32, framesPerRow: groove ? groove[0] : Math.round(fpr), rowsPerBeat: 4, beatsPerBar: 4,
      groove: groove, expansions: sys.expansions.slice(), instruments: []
    });
    song.base = sys.base;
    if (system === "genesis" || system === "hybrid") song.genesisFilter = "model1";
    var X = systemInstruments(system, song, st, styleId);
    var roles = JSON.parse(JSON.stringify(ROLES[system]));
    var twin = st.twin === true || (st.twin === "auto" && (style.twin || system === "genesis" || system === "snes"));
    var orchestra = st.orchestra === true || (st.orchestra === "auto" && style.orchestra);
    if (system === "snes" && orchestra) { roles.orch = roles.snare; roles.snare = roles.kick; }

    var form = planForm(rForm, targetBars, st.loopable, st, styleId);
    var chans = S.channelsFor(song);
    song.patterns = {};
    chans.forEach(function (ch) { song.patterns[ch] = []; });
    song.order = [];

    var prog = style.major ? rRiff.pick(PROGRESSIONS.major.concat(PROGRESSIONS.minor)) : (style.scale === "phrygian" || style.scale === "locrian" ? rRiff.pick(PROGRESSIONS.dark.concat(PROGRESSIONS.minor)) : rRiff.pick(PROGRESSIONS.minor));
    var soloProg = rRiff.pick(PROGRESSIONS.minor);
    var riffs = {
      verse: makeRiff(rRiff, style.verse, style, scale),
      pre: makeRiff(rRiff, style.pre, style, scale),
      breakdown: [riffBar(rRiff, "x..x..x.x..x..x.", style, scale).events, riffBar(rRiff, "x..x..x...x.P---", style, scale).events]
    };
    var chorusTemplate = rRiff.pick(style.chorus);
    var melody = melodyBars(rLead, prog.concat(prog), scale, style.lead === "slow" ? [5, 17] : [7, 21]);
    var solo = soloBars(rLead, soloProg.concat(soloProg), scale, style);
    var arpShape = rLead.pick([[0, 1, 2, 1], [0, 1, 2, 3], [2, 1, 0, 1], [0, 2, 1, 2], [0, 0, 1, 2], [0, 1, 0, 2]]);
    var chipLine = melodyBars(rLead, soloProg.concat(soloProg), scale, [12, 26]);
    var middleLine = melodyBars(rLead, prog.concat(prog), scale, [5, 16]);
    var introKind = !st.loopable && (style.buildIntro ? rForm.chance(0.8) : rForm.chance(0.3)) ? "build" : "riff";

    function blank(n) { var a = new Array(n * 16); for (var i = 0; i < a.length; i++) a[i] = null; return a; }

    function put(rows, ch, at, cell) {
      if (!rows[ch]) rows[ch] = blank(rows.bars);
      if (at >= 0 && at < rows[ch].length) rows[ch][at] = cell;
    }

    function noteCell(note, inst, vol, extra) {
      var c = { note: note, instrument: inst, volume: vol === undefined ? null : vol };
      if (extra) for (var k in extra) c[k] = extra[k];
      return c;
    }

    function off() { return { note: S.NOTE_OFF, instrument: 0, volume: null }; }
    function cut() { return { note: S.NOTE_CUT, instrument: 0, volume: null }; }

    function writeGuitar(rows, bar, ev, section) {
      var base = bar * 16;
      ev.forEach(function (e) {
        var at = base + e.step;
        var semi = e.semi;
        var note = rootNote + (e.kind === "x" ? 0 : semi);
        if (e.kind === "N" && note > rootNote + 14) note -= 12;
        var end = at + e.len;
        if (system === "nes" || system === "gb") {
          var ch = roles.rhythm;
          if (e.kind === "x") put(rows, ch, at, noteCell(note + 12, X.chug, 12));
          else if (e.kind === "P") put(rows, ch, at, noteCell(note + 12, X.power, 13, { arp: 3 }));
          else put(rows, ch, at, noteCell(note + 12, X.note, 13));
          if (e.len > 1) put(rows, ch, end, off());
          return;
        }
        var inst = e.kind === "x" ? X.chug : (e.kind === "P" ? X.power : (X.note !== undefined ? X.note : X.chug));
        var pitch = note + (st.tone !== "crunch" && CLEAN_UP[system] ? 12 : 0);
        if (system === "pce") pitch = note + 12;
        var vol = e.kind === "x" ? 13 : 14;
        [roles.rhythmL, roles.rhythmR].forEach(function (ch, side) {
          if (!ch) return;
          if (side === 1 && (!st.doubleTrack || system === "amiga")) return;
          var extra = {};
          if (side === 0 && roles.rhythmR && st.doubleTrack && system !== "amiga") extra.pan = -48;
          if (side === 1) { extra.pan = 48; extra.fine = 3; }
          put(rows, ch, at, noteCell(pitch, inst, vol, extra));
          if (e.len > 1 || e.kind !== "x") put(rows, ch, end, off());
        });
      });
    }

    function writeBass(rows, bar, ev, section) {
      var base = bar * 16;
      var ch = roles.bass;
      if (!ch) return;
      var bassRoot = system === "nes" || system === "gb" ? rootNote : rootNote - 12;
      var lastSemi = 0;
      ev.forEach(function (e, k) {
        var at = base + e.step;
        var semi = e.kind === "x" || e.kind === "N" ? 0 : e.semi;
        if (style.pedal && semi !== style.pedal) semi = 0;
        if (style.pedal && bar % 4 === 3 && e.step >= 8) semi = style.pedal;
        var note = bassRoot + semi;
        if (system === "pce") note += 12;
        if (bassFeel.pops && !bassFeel.locked && e.kind === "x" && e.step % 4 === 2 && e.step % 8 === 6) note += 12;
        if (bassFeel.approach && !bassFeel.locked && e.kind === "P" && semi !== lastSemi && e.step > 0 && e.len >= 2) {
          var prevAt = at - 1;
          if (!rows[ch] || !rows[ch][prevAt]) put(rows, ch, prevAt, noteCell(note + (semi > lastSemi ? -1 : 1), X.bass, system === "nes" ? null : 13));
        }
        put(rows, ch, at, noteCell(note, X.bass, system === "nes" ? null : 15));
        if (e.len > 1) put(rows, ch, at + e.len, off());
        if (e.kind === "P") lastSemi = semi;
      });
      if (system === "hybrid") {
        ev.forEach(function (e) {
          if (e.kind === "x" && e.step % 4 !== 0) return;
          put(rows, roles.sub, base + e.step, noteCell(rootNote + (e.kind === "P" ? e.semi : 0), X.tri));
        });
      }
    }

    var DRUM_RANK = { snare: 5, kick: 4, tom1: 3, tom2: 3, tom3: 3, crash: 3, china: 3, ride: 2, bell: 2, open: 2, hat: 1 };
    function putDrum(rows, ch, at, cell, piece) {
      var rank = rows.rank || (rows.rank = {});
      var key = ch + "@" + at;
      if (rank[key] !== undefined && rank[key] > DRUM_RANK[piece]) return;
      rank[key] = DRUM_RANK[piece];
      put(rows, ch, at, cell);
    }

    function drumPiece(rows, at, piece, accent) {
      var gm = { kick: 36, snare: 38, hat: 42, open: 46, crash: 49, china: 52, ride: 51, bell: 53, tom1: 48, tom2: 45, tom3: 41 }[piece];
      var put = function (r, ch, a, cell) { putDrum(r, ch, a, cell, piece); };
      switch (system) {
        case "nes":
          if (piece === "kick") put(rows, "dpcm", at, noteCell(48, X.dpcm));
          else if (piece === "snare") { put(rows, "dpcm", at, noteCell(49, X.dpcm)); put(rows, "noise", at, noteCell(60, X.snare, 9)); }
          else if (piece === "tom1" || piece === "tom2") put(rows, "dpcm", at, noteCell(50, X.dpcm));
          else if (piece === "tom3") put(rows, "dpcm", at, noteCell(51, X.dpcm));
          else if (piece === "crash" || piece === "china") put(rows, "noise", at, noteCell(60, X.crash));
          else put(rows, "noise", at, noteCell(60, X.hat));
          return;
        case "epsm":
          if (piece === "kick") put(rows, roles.kick, at, noteCell(60, X.drum, 15));
          else if (piece === "snare") put(rows, roles.snare, at, noteCell(60, X.drum, 15));
          else if (piece === "crash" || piece === "china") put(rows, roles.crash, at, noteCell(60, X.drum, 13));
          else if (piece.indexOf("tom") === 0) put(rows, roles.tom, at, noteCell(60, X.drum, 14));
          else put(rows, roles.hihat, at, noteCell(60, X.drum, piece === "ride" ? 10 : 11));
          return;
        case "genesis":
          if (piece === "kick" || piece === "snare" || piece.indexOf("tom") === 0) {
            put(rows, roles.dac, at, noteCell(gm, X.kit, 15));
          } else if (piece === "crash" || piece === "china") put(rows, roles.hat, at, noteCell(64, X.crash, 14, { duty: 0 }));
          else put(rows, roles.hat, at, noteCell(piece === "ride" ? 90 : 96, X.hat, 11));
          return;
        case "snes":
        case "hybrid":
          if (piece === "kick" || piece.indexOf("tom") === 0) put(rows, roles.kick, at, noteCell(gm, X.kit, 15));
          else if (piece === "snare") put(rows, roles.snare, at, noteCell(gm, X.kit, 15));
          else {
            put(rows, roles.cym, at, noteCell(gm, X.kit, piece === "hat" || piece === "ride" ? 10 : 13));
            if (system === "hybrid" && piece === "hat") put(rows, roles.hat, at, noteCell(60, X.hat, 6));
          }
          return;
        case "amiga":
          put(rows, roles.drums, at, noteCell(gm, X.kit, piece === "hat" || piece === "ride" ? 9 : 15));
          return;
        case "pce":
          if (piece === "kick" || piece === "snare" || piece.indexOf("tom") === 0) put(rows, roles.dda, at, noteCell(gm, X.kit, 15));
          else put(rows, roles.hat, at, noteCell(piece === "crash" || piece === "china" ? 72 : 96, X.hat, piece === "crash" ? 13 : 10));
          return;
        case "gb":
          if (piece === "kick") put(rows, roles.noise, at, noteCell(48, X.kick));
          else if (piece === "snare" || piece.indexOf("tom") === 0) put(rows, roles.noise, at, noteCell(72, X.snare));
          else put(rows, roles.noise, at, noteCell(96, X.hat));
          return;
      }
    }

    var drumFeel = { hats: rDrum.pick(["eighths", "eighths", "sixteenths", "quarters"]), kick: rDrum.pick([0, 0, 3, 10, 14]), fill: rDrum.pick(["toms", "toms", "snare", "mixed", "long"]) };
    var bassFeel = { pops: rBass.chance(0.5), approach: rBass.chance(0.6), locked: rBass.chance(0.3) };

    function writeDrums(rows, bar, beat, opts) {
      var base = bar * 16;
      opts.feel = drumFeel;
      var ev = drumBar(beat, opts);
      var order = { kick: 0, tom1: 1, tom2: 1, tom3: 1, snare: 2, hat: 3, ride: 3, open: 3, crash: 4, china: 4, bell: 3 };
      ev.sort(function (a, b) { return a.step - b.step || order[a.piece] - order[b.piece]; });
      ev.forEach(function (e) { drumPiece(rows, base + e.step, e.piece); });
    }

    function writeLead(rows, bar, ev, kind) {
      var base = bar * 16;
      var leadCh = roles.lead, twinCh = twin ? roles.twin : null;
      var fmLead = roles.fmlead;
      var leadRoot = rootNote + 24;
      if (system === "nes" || system === "gb" || system === "hybrid") leadRoot = rootNote + 24;
      ev.forEach(function (e) {
        var at = base + e.step;
        var note = leadRoot + e.semi;
        while (note > 96) note -= 12;
        var extra = {};
        if (e.slide !== undefined) extra.slide = leadRoot + e.slide;
        if (e.vib) { extra.vibSpeed = 7; extra.vibDepth = 6; }
        if (twinCh) extra.pan = -40;
        put(rows, leadCh, at, noteCell(note, X.lead, e.squeal ? 15 : 14, extra));
        if (e.len > 1) put(rows, leadCh, at + e.len, off());
        if (fmLead) {
          put(rows, fmLead, at, noteCell(note - 12, X.fmlead, 12, e.vib ? { vibSpeed: 7, vibDepth: 5 } : null));
          if (e.len > 1) put(rows, fmLead, at + e.len, off());
        }
        if (twinCh && kind !== "solo") {
          var semi = e.semi, d0 = 0, bd = 99;
          for (var d = -7; d < 21; d++) { var v = degreeToSemi(scale, d); if (Math.abs(v - semi) < bd) { bd = Math.abs(v - semi); d0 = d; } }
          var t = leadRoot + degreeToSemi(scale, d0 - 2);
          var textra = { pan: 40 };
          if (e.vib) { textra.vibSpeed = 7; textra.vibDepth = 6; }
          put(rows, twinCh, at, noteCell(t, X.twin, 12, textra));
          if (e.len > 1) put(rows, twinCh, at + e.len, off());
        }
      });
    }

    function writeOrchestra(rows, bar, rootSemi) {
      if (!orchestra) return;
      var ch = roles.orch || roles.orchPsg;
      if (!ch || X.orch === undefined) return;
      var base = bar * 16;
      var tones = chordTonesSemi(rootSemi, scale);
      var note = rootNote + 24 + tones[bar % 2 === 0 ? 1 : 2];
      put(rows, ch, base, noteCell(note, X.orch, system === "genesis" ? 11 : 12));
      put(rows, ch, base + 15, off());
      if (roles.hit && bar % 4 === 0 && X.hit !== undefined) put(rows, roles.hit, base, noteCell(rootNote + 24 + rootSemi, X.hit, 12));
    }

    function writeArp(rows, bar, rootSemi) {
      var ch = roles.arp;
      if (!ch || X.arp === undefined) return;
      var base = bar * 16;
      var tones = chordTonesSemi(rootSemi, scale);
      var shape = [0, 1, 2, 1];
      for (var i = 0; i < 16; i += 2) put(rows, ch, base + i, noteCell(rootNote + 36 + tones[shape[(i >> 1) % 4]], X.arp, 7, system === "hybrid" ? { pan: 30 } : null));
    }

    function writeArp16(rows, bar, rootSemi, vol) {
      var ch = roles.arp || roles.lead;
      if (!ch) return;
      var inst = X.arp !== undefined ? X.arp : X.lead;
      var base = bar * 16;
      var tones = chordTonesSemi(rootSemi, scale);
      var four = [tones[0], tones[1], tones[2], tones[0] + 12];
      var extra = !roles.arp && twin && roles.twin ? { pan: -40 } : (system === "hybrid" ? { pan: 30 } : null);
      for (var i = 0; i < 16; i++) put(rows, ch, base + i, noteCell(rootNote + 36 + four[arpShape[i % 4]], inst, vol || 6, extra));
    }
    function stopTime(rows, bar, rootSemi, accents) {
      var ev = accents.map(function (a, i) { return { step: a, len: (accents[i + 1] || 16) - a > 3 ? 2 : 1, kind: "P", semi: rootSemi }; });
      writeGuitar(rows, bar, ev, "stop");
      writeBass(rows, bar, ev, "stop");
      accents.forEach(function (a, i) { drumPiece(rows, bar * 16 + a, "kick"); drumPiece(rows, bar * 16 + a, i === 0 ? "crash" : "snare"); });
    }

    var written = {};
    function section(type, bars, lift) {
      lift = lift || 0;
      if (written[type + bars + "^" + lift]) return written[type + bars + "^" + lift];
      var keepRoot = rootNote;
      rootNote += lift;
      var rows = { bars: bars };
      var i, b;
      var beat = style.drums;
      if (type === "intro" && introKind === "build") {
        for (b = 0; b < bars; b++) {
          var rb = riffs.verse[b % 2];
          writeGuitar(rows, b, rb, type);
          var stage = Math.floor(b * 4 / bars);
          if (stage >= 1) for (var hh = 0; hh < 16; hh += 2) drumPiece(rows, b * 16 + hh, "hat");
          if (stage >= 2) { writeBass(rows, b, rb, type); for (var kk = 0; kk < 16; kk += 4) drumPiece(rows, b * 16 + kk, "kick"); }
          if (stage >= 3) writeDrums(rows, b, beat, { crash: false, fill: b === bars - 1 });
          if (style.chipArp && stage >= 1) writeArp16(rows, b, 0, 5);
        }
      } else if (type === "intro") {
        for (b = 0; b < bars; b++) {
          var ri = riffs.verse[b % 2];
          writeGuitar(rows, b, ri, type);
          if (b >= bars - 2) { writeBass(rows, b, ri, type); writeDrums(rows, b, beat, { crash: b === bars - 2, fill: b === bars - 1 }); }
          else if (b === 0) writeDrums(rows, b, "doom", { crash: true });
        }
      } else if (type === "verse" || type === "pre") {
        for (b = 0; b < bars; b++) {
          var r2 = riffs[type][b % 2];
          writeGuitar(rows, b, r2, type);
          writeBass(rows, b, r2, type);
          writeDrums(rows, b, type === "pre" && beat !== "doom" ? "dbeat" : beat, { crash: b === 0, fill: b === bars - 1, variant: b % 2 === 1 });
          if (type === "pre") writeArp(rows, b, riffs.pre[b % 2][0] ? riffs.pre[b % 2][0].semi : 0);
          else if (style.chipArp) writeArp16(rows, b, 0, 6);
        }
      } else if (type === "chorus" || type === "solo") {
        var p = type === "solo" ? soloProg : prog;
        var gbars = progressionBars(rDrum, p.concat(p), chorusTemplate);
        var lines = type === "solo" ? solo : melody;
        for (b = 0; b < bars; b++) {
          if (style.stops && type === "chorus" && b === bars - 1 && bars >= 4) {
            stopTime(rows, b, p[b % p.length], [0, 3, 6, 10]);
            writeLead(rows, b, lines[b % lines.length], type);
            continue;
          }
          writeGuitar(rows, b, gbars[b % gbars.length], type);
          writeBass(rows, b, gbars[b % gbars.length], type);
          writeDrums(rows, b, style.chorusDrums, { crash: b % 4 === 0, china: b % 4 === 2 && beat !== "doom", ride: type === "chorus" && b >= 4, fill: b === bars - 1 });
          writeLead(rows, b, lines[b % lines.length], type);
          writeOrchestra(rows, b, p[b % p.length]);
          if (type === "chorus") writeArp(rows, b, p[b % p.length]);
        }
      } else if (type === "middle") {
        var mp = prog.concat(prog);
        var held = progressionBars(rDrum, mp, "P-------P-------");
        for (b = 0; b < bars; b++) {
          writeGuitar(rows, b, held[b % held.length], type);
          writeBass(rows, b, held[b % held.length], type);
          drumPiece(rows, b * 16, "kick");
          drumPiece(rows, b * 16 + 4, "snare");
          drumPiece(rows, b * 16 + 10, "kick");
          drumPiece(rows, b * 16 + 12, "snare");
          for (var rd = 0; rd < 16; rd += 4) drumPiece(rows, b * 16 + rd, b === 0 && rd === 0 ? "crash" : "ride");
          writeLead(rows, b, middleLine[b % middleLine.length], "middle");
          writeOrchestra(rows, b, mp[b % mp.length]);
        }
      } else if (type === "interlude") {
        for (b = 0; b < bars; b++) {
          var ip = soloProg[b % soloProg.length];
          if (roles.arp) writeArp16(rows, b, ip, 8);
          writeLead(rows, b, chipLine[b % chipLine.length], "solo");
          for (var ih = 0; ih < 16; ih += 2) drumPiece(rows, b * 16 + ih, "hat");
          drumPiece(rows, b * 16, "kick");
          drumPiece(rows, b * 16 + 4, "snare");
          drumPiece(rows, b * 16 + 8, "kick");
          drumPiece(rows, b * 16 + 12, "snare");
        }
      } else if (type === "stop") {
        stopTime(rows, 0, 0, [0]);
        for (var sr = 12; sr < 16; sr++) drumPiece(rows, 16 + sr, "snare");
      } else if (type === "breakdown") {
        for (b = 0; b < bars; b++) {
          var bd = riffs.breakdown[b % 2];
          writeGuitar(rows, b, bd, type);
          writeBass(rows, b, bd, type);
          writeDrums(rows, b, "breakdown", { crash: b === 0, china: true, fill: b === bars - 1 });
        }
      } else if (type === "outro") {
        for (b = 0; b < bars - 1; b++) {
          var ro = riffs.verse[b % 2];
          writeGuitar(rows, b, ro, type);
          writeBass(rows, b, ro, type);
          writeDrums(rows, b, beat, { crash: b === 0, fill: b === bars - 2 });
        }
        var last = [{ step: 0, len: 15, kind: "P", semi: 0 }];
        writeGuitar(rows, bars - 1, last, type);
        writeBass(rows, bars - 1, last, type);
        drumPiece(rows, (bars - 1) * 16, "kick");
        drumPiece(rows, (bars - 1) * 16, "crash");
        if (roles.lead) { put(rows, roles.lead, (bars - 1) * 16, noteCell(rootNote + 36, X.lead, 14, { vibSpeed: 7, vibDepth: 7 })); put(rows, roles.lead, (bars - 1) * 16 + 15, off()); }
      }
      var ids = {};
      chans.forEach(function (ch) {
        var cells = rows[ch] || blank(bars);
        ids[ch] = [];
        for (i = 0; i < bars; i += 2) {
          var pat = cells.slice(i * 16, i * 16 + 32);
          while (pat.length < 32) pat.push(null);
          song.patterns[ch].push(pat);
          ids[ch].push(song.patterns[ch].length - 1);
        }
      });
      written[type + bars + "^" + lift] = ids;
      rootNote = keepRoot;
      return ids;
    }

    var lastChorus = -1;
    form.forEach(function (s, i) { if (s[0] === "chorus") lastChorus = i; });
    var liftBy = style.ascend && !st.loopable ? style.ascend : 0;
    form.forEach(function (s, fi) {
      var ids = section(s[0], s[1], fi === lastChorus ? liftBy : 0);
      var n = ids[chans[0]].length;
      for (var i = 0; i < n; i++) {
        var entry = {};
        chans.forEach(function (ch) { entry[ch] = ids[ch][i]; });
        song.order.push(entry);
      }
    });
    if (st.loopable) {
      song.loopPoint = 0;
    }
    song.mix = {};
    var mixTable = MIX[system] || {};
    Object.keys(roles).forEach(function (role) {
      var ch = roles[role];
      var ct = system === "snes" || system === "amiga" ? CLEAN_MIX_SAMPLES : CLEAN_MIX;
      var cm = st.tone !== "crunch" && CLEAN_UP[system] && ct[role] !== undefined ? ct[role] : 1;
      if (mixTable[role] !== undefined && chans.indexOf(ch) >= 0 && !(song.mix[ch] && song.mix[ch].volume)) song.mix[ch] = { volume: mixTable[role] * cm };
    });

    var seconds = S.songFrames(song) / 60;
    song.name = styleId + "_" + system;
    song.compose = {
      metal: true,
      settings: st,
      summary: {
        style: style.label, system: sys.label, form: form.map(function (s) { return s[0]; }),
        key: C().KEY_NAMES ? C().KEY_NAMES[mod(key, 12)] + " " + style.scale : String(key),
        bpm: Math.round(realBpm), seconds: seconds, tuning: S.noteName(rootNote)
      }
    };
    return song;
  }


  var Tools = {
    powerChords: function (song, sel, fifthCh) {
      var CC = C();
      var notes = CC.notesOf(song, sel.ch, sel.from, sel.to).filter(function (n) { return n.row >= sel.from; });
      var kind = S.channelKind(sel.ch);
      var arpIdx = -1;
      (song.arpeggios || []).forEach(function (a, i) { if (a.name === "Power") arpIdx = i; });
      if (arpIdx < 0) { song.arpeggios.push({ name: "Power", color: "#FF8080", env: S.makeEnvelope([0, 7, 12], 0) }); arpIdx = song.arpeggios.length - 1; }
      if (!fifthCh || fifthCh === sel.ch) {
        notes.forEach(function (n) { var c = CC.getCell(song, sel.ch, n.row); if (c) c.arp = arpIdx; });
        return "made " + notes.length + " power chords with the Power arpeggio";
      }
      var out = notes.map(function (n) { return { row: n.row, len: n.len, note: n.note + 7, instrument: n.instrument, volume: n.volume }; });
      CC.writeNotes(song, fifthCh, out, sel.from, sel.to);
      return "put the fifths of " + notes.length + " notes on " + S.CHANNEL_LABELS[fifthCh] + (kind === "pulse" ? "" : "");
    },

    palmMute: function (song, sel, rows) {
      var CC = C();
      rows = rows || 1;
      var notes = CC.notesOf(song, sel.ch, sel.from, sel.to).filter(function (n) { return n.row >= sel.from; });
      notes.forEach(function (n) {
        if (n.len > rows) {
          var end = n.row + rows;
          if (!CC.getCell(song, sel.ch, end)) CC.setCell(song, sel.ch, end, { note: S.NOTE_CUT, instrument: 0, volume: null });
        }
      });
      return "palm-muted " + notes.length + " notes";
    },

    gallop: function (song, sel) {
      var CC = C();
      var notes = CC.notesOf(song, sel.ch, sel.from, sel.to).filter(function (n) { return n.row >= sel.from; });
      var out = [];
      notes.forEach(function (n) {
        for (var r = n.row; r < n.row + n.len && r < sel.to; r += 4) {
          [[0, 2], [2, 1], [3, 1]].forEach(function (g) { if (r + g[0] < Math.min(sel.to, n.row + n.len)) out.push({ row: r + g[0], len: g[1], note: n.note, instrument: n.instrument, volume: n.volume }); });
        }
      });
      CC.writeNotes(song, sel.ch, out, sel.from, sel.to);
      return "galloped " + notes.length + " notes into " + out.length;
    },

    tremolo: function (song, sel, step) {
      var CC = C();
      step = step || 1;
      var notes = CC.notesOf(song, sel.ch, sel.from, sel.to).filter(function (n) { return n.row >= sel.from; });
      var out = [];
      notes.forEach(function (n) {
        for (var r = n.row; r < n.row + n.len && r < sel.to; r += step) out.push({ row: r, len: step, note: n.note, instrument: n.instrument, volume: n.volume });
      });
      CC.writeNotes(song, sel.ch, out, sel.from, sel.to);
      return "tremolo-picked " + notes.length + " notes into " + out.length;
    },

    bendIn: function (song, sel, semis) {
      var CC = C();
      semis = semis || 2;
      var notes = CC.notesOf(song, sel.ch, sel.from, sel.to).filter(function (n) { return n.row >= sel.from && n.len >= 3; });
      notes.forEach(function (n) {
        var c = CC.getCell(song, sel.ch, n.row);
        c.slide = c.note;
        c.note = c.note - semis;
      });
      return "bent into " + notes.length + " notes";
    },

    diveBomb: function (song, sel) {
      var CC = C();
      var notes = CC.notesOf(song, sel.ch, sel.from, sel.to).filter(function (n) { return n.row >= sel.from; });
      if (!notes.length) return "no notes";
      var last = notes[notes.length - 1];
      var c = CC.getCell(song, sel.ch, last.row);
      c.slide = Math.max(12, c.note - 24);
      return "dive-bombed the note at row " + last.row;
    },

    drums: function (song, sel, beat, system) {
      var CC = C();
      var R = 16;
      var n = 0;
      var ch = sel.ch;
      var kind = S.channelKind(ch);
      var instKit = -1;
      for (var i = 0; i < song.instruments.length; i++) if (song.instruments[i].map) { instKit = i; break; }
      if (instKit < 0 && (kind === "snes" || kind === "amiga" || kind === "opn" || kind === "pce")) {
        var k = S.makeInstrument("kit", { type: "sample", color: "#FF8080", volume: [15] });
        k.map = root.ChipSamples.kitMap();
        song.instruments.push(k);
        instKit = song.instruments.length - 1;
      }
      for (var b = sel.from; b < sel.to; b += R) {
        var bar = drumBar(beat, { crash: b === sel.from, fill: b + R >= sel.to && sel.to - sel.from > R });
        for (var s2 = 0; s2 < R; s2++) if (b + s2 < sel.to) CC.setCell(song, ch, b + s2, null);
        bar.forEach(function (e) {
          var gm = { kick: 36, snare: 38, hat: 42, crash: 49, china: 52, ride: 51, tom1: 48, tom2: 45, tom3: 41 }[e.piece];
          if (b + e.step >= sel.to) return;
          var cur = CC.getCell(song, ch, b + e.step);
          if (cur && cur.note === 38 && e.piece !== "crash") return;
          if (instKit >= 0) CC.setCell(song, ch, b + e.step, { note: gm, instrument: instKit, volume: e.piece === "hat" ? 10 : null });
          else CC.setCell(song, ch, b + e.step, { note: e.piece === "kick" ? 48 : (e.piece === "snare" ? 72 : 96), instrument: 0, volume: e.piece === "hat" ? 8 : null });
          n++;
        });
      }
      return "wrote " + n + " drum hits (" + beat + ")";
    }
  };


  var PORT_MAP = {
    genesis: { lead: "ym4", harmony: "ym2", bass: "ym3", extra: ["ym1", "ym5", "psg1", "psg2", "psg3"], kit: "ym6", hats: "psgn" },
    epsm: { lead: "epfm4", harmony: "epfm2", bass: "epfm3", extra: ["epfm1", "epfm5", "epfm6", "epsq1", "epsq2", "epsq3"], kit: null, hats: "noise", keepBase: true },
    snes: { lead: "snes4", harmony: "snes5", bass: "snes3", extra: ["snes1", "snes2"], kit: "snes7", snareKit: "snes8", hats: "snes6" },
    pce: { lead: "pce4", harmony: "pce2", bass: "pce3", extra: ["pce1"], kit: "pce6", hats: "pce5" },
    gb: { lead: "gbp1", harmony: "gbp2", bass: "gbw", extra: [], kit: null, hats: "gbn" },
    amiga: { lead: "ami4", harmony: "ami2", bass: "ami3", extra: [], kit: "ami1", hats: null },
    hybrid: { lead: "pulse1", harmony: "ym2", bass: "ym3", extra: ["ym1", "ym4", "ym5", "pulse2"], kit: "snes7", snareKit: "snes8", hats: "snes6", keepBase: true }
  };

  var PORT_INSTRUMENTS = {
    fm: { lead: "Lead4Chif (Sonic)", harmony: "RhodesPiano", pad: "StringEssemble 1", pluck: "Marimba (Aladdin)", bass: "FingerBass (Sonic)" },
    sample: { lead: "synth_lead", harmony: "piano", pad: "strings", pluck: "bell", bass: "bass_finger" }
  };

  function roleOfInstrument(inst) {
    var n = ((inst && inst.name) || "").toLowerCase();
    if (/kick|snare|hat|crash|drum|cymbal|tom|clap|ride/.test(n)) return "drum";
    if (/bass/.test(n)) return "bass";
    if (/pad|string|choir/.test(n)) return "pad";
    if (/pluck|arp|bell|harm|echo|keys/.test(n)) return "pluck";
    return "lead";
  }

  function gmForDrum(inst, note, kind) {
    var n = ((inst && inst.name) || "").toLowerCase();
    if (kind === "dpcm") return [36, 38, 48, 45, 39, 41, 36, 57, 50, 49][((note - 48) % 12 + 12) % 12] || 38;
    if (/kick/.test(n)) return 36;
    if (/snare|clap/.test(n)) return 38;
    if (/crash|cymbal/.test(n)) return 49;
    if (/ride/.test(n)) return 51;
    if (/open/.test(n)) return 46;
    if (/tom/.test(n)) return 45;
    return 42;
  }

  function port(src, system) {
    var map = PORT_MAP[system];
    if (!map) throw new Error("no such system: " + system);
    var CC = C();
    var song = S.normalizeSong(JSON.parse(JSON.stringify(src)));
    var srcChans = S.channelsFor(song);
    var sys = SYSTEMS[system];
    var out = S.makeSong({
      name: song.name, patternRows: song.patternRows, framesPerRow: song.framesPerRow, rowsPerBeat: song.rowsPerBeat,
      beatsPerBar: song.beatsPerBar, groove: song.groove, loop: song.loop, loopPoint: song.loopPoint,
      expansions: sys.expansions.slice(), instruments: [], arpeggios: song.arpeggios
    });
    out.base = !!map.keepBase || sys.base;
    if (system === "genesis" || system === "hybrid") out.genesisFilter = "model1";
    var chans = S.channelsFor(out);
    out.patterns = {};
    chans.forEach(function (ch) { out.patterns[ch] = []; });
    out.order = song.order.map(function () { var e = {}; chans.forEach(function (ch) { e[ch] = 0; }); return e; });
    chans.forEach(function (ch) { for (var o = 0; o < out.order.length; o++) { out.patterns[ch].push(S.emptyPattern(out.patternRows)); out.order[o][ch] = o; } });
    var total = out.order.length * out.patternRows;

    var made = {};
    function instFor(role, ch) {
      var info = S.CHANNEL_INFO[ch];
      var type = root.Chip16.typeForChannel(ch);
      var key = role + "@" + type;
      if (made[key] !== undefined) return made[key];
      var inst;
      if (type === "opn") {
        var p = root.ChipFM && root.ChipFM.find(PORT_INSTRUMENTS.fm[role] || PORT_INSTRUMENTS.fm.lead);
        inst = S.makeInstrument(role + " fm", { type: "opn", color: "#F97316", volume: [15] });
        if (p) inst.fm = JSON.parse(JSON.stringify(p.fm));
      } else if (type === "sample") {
        inst = S.makeInstrument(role, { type: "sample", color: "#E879F9", volume: role === "pad" ? [8, 11, 13, 14, 14, 13] : [15], volumeLoop: role === "pad" ? 5 : undefined });
        inst.lib = PORT_INSTRUMENTS.sample[role] || "synth_lead";
        var li = root.ChipSamples.info(inst.lib);
        inst.root = li ? li.root : 60;
        inst.snes = { adsr: true, ar: 15, dr: 7, sl: 7, sr: 0, echo: role === "lead" || role === "pad" };
      } else if (type === "wave") {
        inst = S.presetForType("wave", role + " wave");
      } else if (type === "s5b") {
        inst = S.presetForType("s5b", role + " square");
      } else {
        inst = S.makeInstrument(role, { volume: [15, 14, 13, 12, 12, 11], volumeLoop: 5, duty: [role === "lead" ? 1 : 2] });
      }
      out.instruments.push(inst);
      return (made[key] = out.instruments.length - 1);
    }
    var kitIndex = -1;
    function kit() {
      if (kitIndex >= 0) return kitIndex;
      var k = S.makeInstrument("kit", { type: "sample", color: "#FF8080", volume: [15] });
      k.map = root.ChipSamples.kitMap();
      out.instruments.push(k);
      return (kitIndex = out.instruments.length - 1);
    }
    var noiseInst = {};
    function copyInst(i) {
      if (noiseInst[i] !== undefined) return noiseInst[i];
      out.instruments.push(S.cloneInstrument(song.instruments[i]));
      return (noiseInst[i] = out.instruments.length - 1);
    }

    function copyNotes(fromCh, toCh, role, transpose) {
      CC.notesOf(song, fromCh).forEach(function (n) {
        var cell = JSON.parse(JSON.stringify(n.cell));
        cell.note = Math.max(12, Math.min(108, n.note + (transpose || 0)));
        if (cell.slide !== undefined && cell.slide !== null) cell.slide += transpose || 0;
        cell.instrument = instFor(role, toCh);
        CC.writeNote(out, toCh, { row: n.row, len: n.len, note: cell.note, instrument: cell.instrument, volume: n.volume, cell: cell });
      });
    }

    var melodic = srcChans.filter(function (ch) { var k = S.channelKind(ch); return k !== "noise" && k !== "dpcm" && k !== "rhythm" && k !== "snnoise" && k !== "gbnoise"; });
    var stats = melodic.map(function (ch) {
      var ns = CC.notesOf(song, ch);
      var avg = ns.length ? ns.reduce(function (a, n) { return a + n.note; }, 0) / ns.length : 0;
      return { ch: ch, notes: ns, avg: avg, count: ns.length };
    }).filter(function (s2) { return s2.count > 0; });
    var bassSrc = stats.slice().sort(function (a, b) { return a.avg - b.avg; })[0];
    var others = stats.filter(function (s2) { return s2 !== bassSrc; }).sort(function (a, b) { return b.count - a.count; });
    var targets = [map.lead, map.harmony].concat(map.extra);
    if (bassSrc) copyNotes(bassSrc.ch, map.bass, "bass", S.channelKind(map.bass) === "triangle" ? 0 : (bassSrc.avg > 52 ? -12 : 0));
    others.forEach(function (s2, i) {
      var to = targets[i];
      if (!to || chans.indexOf(to) < 0) return;
      var role = i === 0 ? "lead" : roleOfInstrument(song.instruments[s2.notes[0].instrument]);
      if (role === "drum" || role === "bass") role = "pluck";
      copyNotes(s2.ch, to, role, 0);
    });

    srcChans.forEach(function (ch) {
      var k = S.channelKind(ch);
      if (k !== "noise" && k !== "dpcm" && k !== "rhythm") return;
      CC.notesOf(song, ch).forEach(function (n) {
        var inst = song.instruments[n.instrument];
        var gm = gmForDrum(inst, n.note, k);
        var cymbal = gm === 42 || gm === 46 || gm === 49 || gm === 51;
        if (system === "epsm") {
          var rh = { 36: "eprh1", 38: "eprh2", 49: "eprh3", 51: "eprh3", 42: "eprh4", 46: "eprh4", 45: "eprh5", 48: "eprh5", 41: "eprh5", 39: "eprh6" }[gm] || "eprh4";
          CC.setCell(out, rh, n.row, { note: 60, instrument: instFor("drum", rh), volume: n.volume });
          return;
        }
        var to = cymbal ? map.hats : (gm === 38 && map.snareKit ? map.snareKit : map.kit);
        if (!to && !cymbal && map.hats) to = map.hats;
        if (!to || chans.indexOf(to) < 0) return;
        var tk = S.channelKind(to);
        var cell;
        if (tk === "noise" || tk === "snnoise" || tk === "gbnoise" || (tk === "pce" && cymbal)) {
          cell = { note: tk === "noise" ? n.note : (gm === 36 ? 48 : (gm === 38 ? 72 : 96)), instrument: tk === "noise" ? copyInst(n.instrument) : instFor("drum", to), volume: n.volume };
          if (tk !== "noise") out.instruments[cell.instrument].noiseMode = 0;
        } else {
          cell = { note: gm, instrument: kit(), volume: n.volume };
        }
        var at = n.row;
        var cur = CC.getCell(out, to, at);
        if (cur && cur.note === 38 && gm !== 38) return;
        CC.setCell(out, to, at, cell);
      });
    });
    out.mix = out.mix || {};
    var bk = S.channelKind(map.bass);
    if (bk !== "triangle" && bk !== "gbwave") out.mix[map.bass] = { volume: 0.55 };
    if (map.kit && chans.indexOf(map.kit) >= 0) out.mix[map.kit] = { volume: 0.8 };
    if (chans.indexOf(map.lead) >= 0 && S.channelKind(map.lead) !== "pulse") out.mix[map.lead] = { volume: 1.2 };
    out.name = (song.name || "song") + "_" + system;
    return out;
  }

  var BEAT_NAMES = { skank: "skank beat (thrash)", double: "double kick", gallop: "gallop", rock: "rock", blast: "blast beat", breakdown: "breakdown", doom: "doom", dbeat: "d-beat", halftime: "half time (nu metal)", drive: "chip drive (8-bit action)" };

  var ChipMetal = {
    STYLES: STYLES,
    ERAS: ERAS,
    eraOf: eraOf,
    STYLE_ORDER: STYLE_ORDER,
    SYSTEMS: SYSTEMS,
    SYSTEM_ORDER: SYSTEM_ORDER,
    SCALES: SCALES,
    BEATS: BEATS,
    BEAT_NAMES: BEAT_NAMES,
    PROGRESSIONS: PROGRESSIONS,
    ROLES: ROLES,
    MIX: MIX,
    defaultSettings: defaultSettings,
    reroll: reroll,
    compose: compose,
    riffBar: riffBar,
    drumBar: drumBar,
    Tools: Tools,
    port: port,
    PORT_MAP: PORT_MAP
  };

  root.ChipMetal = ChipMetal;
  if (typeof module === "object" && module.exports) module.exports = ChipMetal;
})(typeof window !== "undefined" ? window : globalThis);

