(function (root) {
  "use strict";

  var S = root.ChipSynth;

  var VRC7_TONES = [
    0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
    0x03, 0x21, 0x05, 0x06, 0xe8, 0x81, 0x42, 0x27,
    0x13, 0x41, 0x14, 0x0d, 0xd8, 0xf6, 0x23, 0x12,
    0x11, 0x11, 0x08, 0x08, 0xfa, 0xb2, 0x20, 0x12,
    0x31, 0x61, 0x0c, 0x07, 0xa8, 0x64, 0x61, 0x27,
    0x32, 0x21, 0x1e, 0x06, 0xe1, 0x76, 0x01, 0x28,
    0x02, 0x01, 0x06, 0x00, 0xa3, 0xe2, 0xf4, 0xf4,
    0x21, 0x61, 0x1d, 0x07, 0x82, 0x81, 0x11, 0x07,
    0x23, 0x21, 0x22, 0x17, 0xa2, 0x72, 0x01, 0x17,
    0x35, 0x11, 0x25, 0x00, 0x40, 0x73, 0x72, 0x01,
    0xb5, 0x01, 0x0f, 0x0f, 0xa8, 0xa5, 0x51, 0x02,
    0x17, 0xc1, 0x24, 0x07, 0xf8, 0xf8, 0x22, 0x12,
    0x71, 0x23, 0x11, 0x06, 0x65, 0x74, 0x18, 0x16,
    0x01, 0x02, 0xd3, 0x05, 0xc9, 0x95, 0x03, 0x02,
    0x61, 0x63, 0x0c, 0x00, 0x94, 0xc0, 0x33, 0xf6,
    0x21, 0x72, 0x0d, 0x00, 0xc1, 0xd5, 0x56, 0x06
  ];

  var DP_BITS = 19, DP_WIDTH = 1 << DP_BITS, PG_BITS = 10, PG_WIDTH = 1 << PG_BITS, DP_BASE_BITS = DP_BITS - PG_BITS;
  var EG_STEP = 0.375, EG_BITS = 7, EG_MUTE = (1 << EG_BITS) - 1, EG_MAX = EG_MUTE - 3;
  var TL_BITS = 6, SL_BITS = 4, DAMPER_RATE = 12;
  var PM_PG_BITS = 3, PM_DP_BITS = 22, PM_DP_WIDTH = 1 << PM_DP_BITS;
  var ATTACK = 0, DECAY = 1, SUSTAIN = 2, RELEASE = 3, DAMP = 4;
  var UPDATE_WF = 1, UPDATE_TLL = 2, UPDATE_RKS = 4, UPDATE_EG = 8, UPDATE_ALL = 255;

  function TL2EG(d) { return d << (EG_BITS - TL_BITS); }

  var exp_table = new Uint16Array(256);
  var fullsin_table = new Uint16Array(PG_WIDTH);
  var halfsin_table = new Uint16Array(PG_WIDTH);
  (function () {
    for (var x = 0; x < 256; x++) exp_table[x] = Math.round((Math.pow(2, x / 256) - 1) * 1024);
    for (x = 0; x < PG_WIDTH / 4; x++) fullsin_table[x] = Math.round(-Math.log(Math.sin((x + 0.5) * Math.PI / (PG_WIDTH / 4) / 2)) / Math.LN2 * 256);
    for (x = 0; x < PG_WIDTH / 4; x++) fullsin_table[PG_WIDTH / 4 + x] = fullsin_table[PG_WIDTH / 4 - x - 1];
    for (x = 0; x < PG_WIDTH / 2; x++) fullsin_table[PG_WIDTH / 2 + x] = 0x8000 | fullsin_table[x];
    for (x = 0; x < PG_WIDTH / 2; x++) halfsin_table[x] = fullsin_table[x];
    for (x = PG_WIDTH / 2; x < PG_WIDTH; x++) halfsin_table[x] = 0xfff;
  })();
  var wave_table_map = [fullsin_table, halfsin_table];

  var pm_table = [
    [0, 0, 0, 0, 0, 0, 0, 0], [0, 0, 1, 0, 0, 0, -1, 0], [0, 1, 2, 1, 0, -1, -2, -1], [0, 1, 3, 1, 0, -1, -3, -1],
    [0, 2, 4, 2, 0, -2, -4, -2], [0, 2, 5, 2, 0, -2, -5, -2], [0, 3, 6, 3, 0, -3, -6, -3], [0, 3, 7, 3, 0, -3, -7, -3]
  ];

  var am_table = (function () {
    var a = [];
    for (var v = 0; v <= 12; v++) for (var k = 0; k < 8; k++) a.push(v);
    a.push(13, 13, 13);
    for (v = 12; v >= 1; v--) for (k = 0; k < 8; k++) a.push(v);
    for (k = 0; k < 7; k++) a.push(0);
    return a;
  })();

  var eg_step_tables = [[0, 1, 0, 1, 0, 1, 0, 1], [0, 1, 0, 1, 1, 1, 0, 1], [0, 1, 1, 1, 0, 1, 1, 1], [0, 1, 1, 1, 1, 1, 1, 1]];
  var ml_table = [1, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 20, 24, 24, 30, 30];
  var kl_table = [0, 9, 12, 13.875, 15, 16.125, 16.875, 17.625, 18, 18.75, 19.125, 19.5, 19.875, 20.25, 20.625, 21].map(function (x) { return x * 2; });

  var tll_table = [];
  (function () {
    for (var fnum = 0; fnum < 16; fnum++) for (var block = 0; block < 8; block++) {
      var byTl = [];
      for (var TL = 0; TL < 64; TL++) {
        var byKl = [];
        for (var KL = 0; KL < 4; KL++) {
          if (KL === 0) byKl.push(TL2EG(TL));
          else {
            var tmp = Math.trunc(kl_table[fnum] - 2 * 3.0 * (7 - block));
            byKl.push(tmp <= 0 ? TL2EG(TL) : Math.trunc((tmp >> (3 - KL)) / EG_STEP) + TL2EG(TL));
          }
        }
        byTl.push(byKl);
      }
      tll_table[(block << 4) | fnum] = byTl;
    }
  })();
  var rks_table = [];
  (function () {
    for (var fnum8 = 0; fnum8 < 2; fnum8++) for (var block = 0; block < 8; block++) {
      rks_table[(block << 1) | fnum8] = [block >> 1, (block << 1) + fnum8];
    }
  })();

  function dumpToPatch(d, off) {
    return [
      { AM: (d[off] >> 7) & 1, PM: (d[off] >> 6) & 1, EG: (d[off] >> 5) & 1, KR: (d[off] >> 4) & 1, ML: d[off] & 15, KL: (d[off + 2] >> 6) & 3, TL: d[off + 2] & 63, FB: d[off + 3] & 7, WF: (d[off + 3] >> 3) & 1, AR: (d[off + 4] >> 4) & 15, DR: d[off + 4] & 15, SL: (d[off + 6] >> 4) & 15, RR: d[off + 6] & 15 },
      { AM: (d[off + 1] >> 7) & 1, PM: (d[off + 1] >> 6) & 1, EG: (d[off + 1] >> 5) & 1, KR: (d[off + 1] >> 4) & 1, ML: d[off + 1] & 15, KL: (d[off + 3] >> 6) & 3, TL: 0, FB: 0, WF: (d[off + 3] >> 4) & 1, AR: (d[off + 5] >> 4) & 15, DR: d[off + 5] & 15, SL: (d[off + 7] >> 4) & 15, RR: d[off + 7] & 15 }
    ];
  }

  function Slot(number) {
    this.number = number;
    this.type = number % 2;
    this.patch = null;
    this.output = [0, 0];
    this.wave_table = fullsin_table;
    this.pg_phase = 0;
    this.pg_out = 0;
    this.pg_keep = 0;
    this.eg_state = RELEASE;
    this.eg_shift = 0;
    this.eg_rate_h = 0;
    this.eg_rate_l = 0;
    this.rks = 0;
    this.tll = 0;
    this.sus_flag = 0;
    this.blk_fnum = 0;
    this.blk = 0;
    this.fnum = 0;
    this.volume = 0;
    this.eg_out = EG_MUTE;
    this.update_requests = 0;
  }

  function getParameterRate(s) {
    switch (s.eg_state) {
      case ATTACK: return s.patch.AR;
      case DECAY: return s.patch.DR;
      case SUSTAIN: return s.patch.EG ? 0 : s.patch.RR;
      case RELEASE: return s.sus_flag ? 5 : (s.patch.EG ? s.patch.RR : 7);
      case DAMP: return DAMPER_RATE;
    }
    return 0;
  }

  function commitSlotUpdate(s) {
    if (s.update_requests & UPDATE_WF) s.wave_table = wave_table_map[s.patch.WF];
    if (s.update_requests & UPDATE_TLL) {
      s.tll = (s.type & 1) === 0 ? tll_table[s.blk_fnum >> 5][s.patch.TL][s.patch.KL] : tll_table[s.blk_fnum >> 5][s.volume][s.patch.KL];
    }
    if (s.update_requests & UPDATE_RKS) s.rks = rks_table[s.blk_fnum >> 8][s.patch.KR];
    if (s.update_requests & (UPDATE_RKS | UPDATE_EG)) {
      var p = getParameterRate(s);
      if (p === 0) {
        s.eg_shift = 0; s.eg_rate_h = 0; s.eg_rate_l = 0;
        s.update_requests = 0;
        return;
      }
      s.eg_rate_h = Math.min(15, p + (s.rks >> 2));
      s.eg_rate_l = s.rks & 3;
      if (s.eg_state === ATTACK) s.eg_shift = (0 < s.eg_rate_h && s.eg_rate_h < 12) ? (13 - s.eg_rate_h) : 0;
      else s.eg_shift = s.eg_rate_h < 13 ? 13 - s.eg_rate_h : 0;
    }
    s.update_requests = 0;
  }

  function lookupAttackStep(s, counter) {
    var index;
    switch (s.eg_rate_h) {
      case 12: index = (counter & 0xc) >> 1; return 4 - eg_step_tables[s.eg_rate_l][index];
      case 13: index = (counter & 0xc) >> 1; return 3 - eg_step_tables[s.eg_rate_l][index];
      case 14: index = (counter & 0xc) >> 1; return 2 - eg_step_tables[s.eg_rate_l][index];
      case 0: case 15: return 0;
      default: index = counter >> s.eg_shift; return eg_step_tables[s.eg_rate_l][index & 7] ? 4 : 0;
    }
  }

  function lookupDecayStep(s, counter) {
    var index;
    switch (s.eg_rate_h) {
      case 0: return 0;
      case 13: index = ((counter & 0xc) >> 1) | (counter & 1); return eg_step_tables[s.eg_rate_l][index];
      case 14: index = (counter & 0xc) >> 1; return eg_step_tables[s.eg_rate_l][index] + 1;
      case 15: return 2;
      default: index = counter >> s.eg_shift; return eg_step_tables[s.eg_rate_l][index & 7];
    }
  }

  function startEnvelope(s) {
    if (Math.min(15, s.patch.AR + (s.rks >> 2)) === 15) { s.eg_state = DECAY; s.eg_out = 0; }
    else { s.eg_state = ATTACK; s.eg_out = EG_MUTE; }
    if (!s.pg_keep) s.pg_phase = 0;
    s.update_requests |= UPDATE_EG;
  }

  function calcEnvelope(s, buddy, counter) {
    var mask = (1 << s.eg_shift) - 1, st;
    if (s.eg_state === ATTACK) {
      if (0 < s.eg_out && s.eg_rate_h > 0 && (counter & mask & ~3) === 0) {
        st = lookupAttackStep(s, counter);
        if (0 < st) s.eg_out = Math.max(0, s.eg_out - (s.eg_out >> st) - 1);
      }
    } else if (s.eg_rate_h > 0 && (counter & mask) === 0) {
      s.eg_out = Math.min(EG_MUTE, s.eg_out + lookupDecayStep(s, counter));
    }
    switch (s.eg_state) {
      case DAMP:
        if (s.eg_out >= EG_MAX) {
          startEnvelope(s);
          if (buddy && !buddy.pg_keep) buddy.pg_phase = 0;
        }
        break;
      case ATTACK:
        if (s.eg_out === 0) { s.eg_state = DECAY; s.update_requests |= UPDATE_EG; }
        break;
      case DECAY:
        if ((s.eg_out >> (EG_BITS - SL_BITS)) === s.patch.SL) { s.eg_state = SUSTAIN; s.update_requests |= UPDATE_EG; }
        break;
    }
  }

  function calcPhase(s, pmPhase) {
    var pm = s.patch.PM ? pm_table[(s.fnum >> 6) & 7][pmPhase >> (PM_DP_BITS - PM_PG_BITS)] : 0;
    s.pg_phase += (((s.fnum & 0x1ff) * 2 + pm) * ml_table[s.patch.ML]) << s.blk >> 2;
    s.pg_phase &= DP_WIDTH - 1;
    s.pg_out = s.pg_phase >> DP_BASE_BITS;
  }

  function lookupExp(i) {
    var t = exp_table[(i & 0xff) ^ 0xff] + 1024;
    var res = t >> ((i & 0x7f00) >> 8);
    return ((i & 0x8000) ? ~res : res) << 1;
  }

  function toLinear(h, s, am) {
    if (s.eg_out >= EG_MAX) return 0;
    var att = Math.min(127, s.eg_out + s.tll + am) << 4;
    return lookupExp((h + att) & 0xffff);
  }

  function OPLL() {
    this.reg = new Uint8Array(0x40);
    this.patch = [];
    for (var i = 0; i < 16; i++) { var pp = dumpToPatch(VRC7_TONES, i * 8); this.patch.push(pp[0], pp[1]); }
    this.slot = [];
    for (i = 0; i < 12; i++) this.slot.push(new Slot(i));
    this.patch_number = [0, 0, 0, 0, 0, 0];
    this.slot_key_status = 0;
    this.eg_counter = 0;
    this.pm_phase = 0;
    this.am_phase = 0;
    this.lfo_am = 0;
    this.pm_dphase = PM_DP_WIDTH / (1024 * 8);
    this.ch_out = new Int32Array(6);
    for (i = 0; i < 6; i++) this.setPatchNumber(i, 0);
  }

  OPLL.prototype.setPatchNumber = function (ch, num) {
    this.patch_number[ch] = num;
    this.slot[ch * 2].patch = this.patch[num * 2];
    this.slot[ch * 2 + 1].patch = this.patch[num * 2 + 1];
    this.slot[ch * 2].update_requests |= UPDATE_ALL;
    this.slot[ch * 2 + 1].update_requests |= UPDATE_ALL;
  };

  OPLL.prototype.updateKeyStatus = function () {
    var next = 0;
    for (var ch = 0; ch < 6; ch++) if (this.reg[0x20 + ch] & 0x10) next |= 3 << (ch * 2);
    var changed = this.slot_key_status ^ next;
    for (var i = 0; i < 12; i++) {
      if (!((changed >> i) & 1)) continue;
      var s = this.slot[i];
      if ((next >> i) & 1) { s.eg_state = DAMP; s.update_requests |= UPDATE_EG; }
      else if (s.type & 1) { s.eg_state = RELEASE; s.update_requests |= UPDATE_EG; }
    }
    this.slot_key_status = next;
  };

  OPLL.prototype.setFnumber = function (ch, fnum) {
    var c = this.slot[ch * 2 + 1], m = this.slot[ch * 2];
    [c, m].forEach(function (s) { s.fnum = fnum; s.blk_fnum = (s.blk_fnum & 0xe00) | (fnum & 0x1ff); s.update_requests |= UPDATE_EG | UPDATE_RKS | UPDATE_TLL; });
  };

  OPLL.prototype.setBlock = function (ch, blk) {
    var c = this.slot[ch * 2 + 1], m = this.slot[ch * 2];
    [c, m].forEach(function (s) { s.blk = blk; s.blk_fnum = ((blk & 7) << 9) | (s.blk_fnum & 0x1ff); s.update_requests |= UPDATE_EG | UPDATE_RKS | UPDATE_TLL; });
  };

  OPLL.prototype.writeReg = function (reg, data) {
    data &= 0xff;
    reg &= 0x3f;
    if ((0x19 <= reg && reg <= 0x1f) || (0x29 <= reg && reg <= 0x2f) || (0x39 <= reg && reg <= 0x3f)) reg -= 9;
    this.reg[reg] = data;
    var p0 = this.patch[0], p1 = this.patch[1], i, self = this;
    function custom(slotSide, flags) {
      for (i = 0; i < 6; i++) if (self.patch_number[i] === 0) self.slot[i * 2 + slotSide].update_requests |= flags;
    }
    switch (reg) {
      case 0x00: p0.AM = (data >> 7) & 1; p0.PM = (data >> 6) & 1; p0.EG = (data >> 5) & 1; p0.KR = (data >> 4) & 1; p0.ML = data & 15; custom(0, UPDATE_RKS | UPDATE_EG); break;
      case 0x01: p1.AM = (data >> 7) & 1; p1.PM = (data >> 6) & 1; p1.EG = (data >> 5) & 1; p1.KR = (data >> 4) & 1; p1.ML = data & 15; custom(1, UPDATE_RKS | UPDATE_EG); break;
      case 0x02: p0.KL = (data >> 6) & 3; p0.TL = data & 63; custom(0, UPDATE_TLL); break;
      case 0x03: p1.KL = (data >> 6) & 3; p1.WF = (data >> 4) & 1; p0.WF = (data >> 3) & 1; p0.FB = data & 7; custom(0, UPDATE_WF); custom(1, UPDATE_WF | UPDATE_TLL); break;
      case 0x04: p0.AR = (data >> 4) & 15; p0.DR = data & 15; custom(0, UPDATE_EG); break;
      case 0x05: p1.AR = (data >> 4) & 15; p1.DR = data & 15; custom(1, UPDATE_EG); break;
      case 0x06: p0.SL = (data >> 4) & 15; p0.RR = data & 15; custom(0, UPDATE_EG); break;
      case 0x07: p1.SL = (data >> 4) & 15; p1.RR = data & 15; custom(1, UPDATE_EG); break;
      default:
        if (reg >= 0x10 && reg <= 0x15) { var ch = reg - 0x10; this.setFnumber(ch, data + ((this.reg[0x20 + ch] & 1) << 8)); }
        else if (reg >= 0x20 && reg <= 0x25) {
          var ch2 = reg - 0x20;
          this.setFnumber(ch2, ((data & 1) << 8) + this.reg[0x10 + ch2]);
          this.setBlock(ch2, (data >> 1) & 7);
          var c = this.slot[ch2 * 2 + 1];
          c.sus_flag = (data >> 5) & 1;
          c.update_requests |= UPDATE_EG;
          this.updateKeyStatus();
        } else if (reg >= 0x30 && reg <= 0x35) {
          var ch3 = reg - 0x30;
          this.setPatchNumber(ch3, (data >> 4) & 15);
          var car = this.slot[ch3 * 2 + 1];
          car.volume = (data & 15) << 2;
          car.update_requests |= UPDATE_TLL;
        }
    }
  };

  OPLL.prototype.update = function () {
    this.pm_phase = (this.pm_phase + this.pm_dphase) & (PM_DP_WIDTH - 1);
    this.am_phase += 1;
    this.lfo_am = am_table[(this.am_phase >> 6) % am_table.length];
    this.eg_counter = (this.eg_counter + 1) & 0xffff;
    var i, s;
    for (i = 0; i < 12; i++) {
      s = this.slot[i];
      var buddy = s.type === 0 ? this.slot[i + 1] : this.slot[i - 1];
      if (s.update_requests) commitSlotUpdate(s);
      calcEnvelope(s, buddy, this.eg_counter);
      calcPhase(s, this.pm_phase);
    }
    for (var ch = 0; ch < 6; ch++) {
      var mod = this.slot[ch * 2], carS = this.slot[ch * 2 + 1];
      var fb = mod.patch.FB > 0 ? (mod.output[1] + mod.output[0]) >> (9 - mod.patch.FB) : 0;
      var am = mod.patch.AM ? this.lfo_am : 0;
      mod.output[1] = mod.output[0];
      mod.output[0] = toLinear(mod.wave_table[(mod.pg_out + fb) & (PG_WIDTH - 1)], mod, am);
      var fm = mod.output[0];
      var amc = carS.patch.AM ? this.lfo_am : 0;
      carS.output[1] = carS.output[0];
      carS.output[0] = toLinear(carS.wave_table[(carS.pg_out + 2 * (fm >> 1)) & (PG_WIDTH - 1)], carS, amc);
      this.ch_out[ch] = -carS.output[0] >> 1;
    }
  };


  var VRC7_RATE = 3579545 / 72;
  var NB = root.Chip16.NativeBus;

  function Vrc7Bus(outRate, opts) {
    NB.call(this, outRate, VRC7_RATE);
    this.opll = new OPLL();
    this.hp = new root.Chip16.OnePole(VRC7_RATE, 20, true);
    this.customOwner = null;
  }
  Vrc7Bus.prototype = Object.create(NB.prototype);
  Vrc7Bus.prototype.constructor = Vrc7Bus;

  Vrc7Bus.prototype.add = function (v, slot) {
    NB.prototype.add.call(this, v, slot);
    v.opllBus = this;
    v.opllCh = parseInt(String(v.channel).replace(/\D/g, ""), 10) - 1;
    v.vrcHi = 0;
  };

  Vrc7Bus.prototype.tick = function () {
    var o = this.opll;
    o.update();
    var L = 0, R = 0, voices = this.voices;
    for (var i = 0; i < voices.length; i++) {
      var v = voices[i];
      var s = o.ch_out[v.opllCh] / 2048;
      var gl = this.gainL(i);
      if (!this.meter(i, s * gl)) continue;
      L += s * gl;
      R += s * this.gainR(i);
    }
    this.l = L;
    this.r = R;
  };

  function vrc7Write(v, keyOn, trigger) {
    var bus = v.opllBus;
    if (!bus || !v.instrument) return;
    var o = bus.opll, ch = v.opllCh, inst = v.instrument;
    var patch = inst.fmPatch === undefined ? 1 : (inst.fmPatch | 0);
    if (patch === 0 && (trigger || bus.customOwner !== inst)) {
      var regs = inst.fmRegs || [];
      for (var r = 0; r < 8; r++) o.writeReg(r, regs[r] || 0);
      bus.customOwner = inst;
    }
    var vol = Math.round(v.currentVolume() * 15);
    o.writeReg(0x30 + ch, (patch << 4) | (15 - Math.max(0, Math.min(15, vol))));
    var f = S.noteFrequency(v.currentPitch(0));
    var fnum = f * 524288 / VRC7_RATE, blk = 0;
    while (fnum >= 512 && blk < 7) { fnum /= 2; blk++; }
    fnum = Math.max(0, Math.min(511, Math.round(fnum)));
    o.writeReg(0x10 + ch, fnum & 0xff);
    var hi = (keyOn ? 0x10 : 0) | ((blk & 7) << 1) | ((fnum >> 8) & 1);
    if (trigger && (v.vrcHi & 0x10)) o.writeReg(0x20 + ch, 0);
    o.writeReg(0x20 + ch, hi);
    v.vrcHi = hi;
  }

  S.registerBus("vrc7", Vrc7Bus);
  S.registerKind("fm", {
    gain: 1.64,
    bus: "vrc7",
    noteOn: function (v, restart) { vrc7Write(v, true, restart); },
    noteOff: function (v) {
      v.released = true;
      v.releaseTick = 0;
      vrc7Write(v, false, false);
      return true;
    },
    cut: function (v) { if (v.opllBus) { v.opllBus.opll.writeReg(0x20 + v.opllCh, v.vrcHi & ~0x30); v.vrcHi &= ~0x30; } },
    frame: function (v) {
      vrc7Write(v, !v.released, false);
      if (v.released && v.opllBus) {
        var car = v.opllBus.opll.slot[v.opllCh * 2 + 1];
        if (car.eg_out >= EG_MAX) v.active = false;
      }
    }
  });

  var ChipOPLL = { OPLL: OPLL, VRC7_TONES: VRC7_TONES, VRC7_RATE: VRC7_RATE, Vrc7Bus: Vrc7Bus };
  root.ChipOPLL = ChipOPLL;
  if (typeof module === "object" && module.exports) module.exports = ChipOPLL;
})(typeof window !== "undefined" ? window : globalThis);

