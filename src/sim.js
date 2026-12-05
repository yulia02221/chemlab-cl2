/* sim.js — 氯气的实验室制备与性质验证：物理/化学状态引擎 */
window.AF = window.AF || {};
(function (AF) {
  "use strict";

  var R = 8.314, TAMB = 293.15, P0 = 101325;
  var VM = R * TAMB / P0 * 1000;          // L/mol，20 ℃ 下的摩尔体积

  /* ------------------------------------------------------------ 几何容积 */
  var WASH_LEVEL = 5.60;      // 洗气瓶液面（局部 y），长导管末端在 1.30
  var BEAKER_LEVEL = 5.10;    // 尾气吸收液面（局部 y），漏斗口沿在 1.90
  var VFLASK = AF.volAt(AF.FLASK_INNER, AF.FLASK_TOTAL);
  var VSEP_BODY = AF.volAt(AF.SEP_INNER, AF.SEP_BODY_Y0);
  var VWASH = AF.volAt(AF.WASH_INNER, 13.20);
  var VWASH_LIQ = AF.volAt(AF.WASH_INNER, WASH_LEVEL);
  var VCOL = AF.volAt(AF.COL_INNER, 12.60);
  var VBEAKER_LIQ = AF.volAt(AF.BK_INNER, BEAKER_LEVEL);

  /* ------------------------------------------------------------ 化学常数 */
  var CHCL = 12.0;          // mol/L，浓盐酸
  var VHCL0 = 0.060;        // L，加入分液漏斗的浓盐酸
  var N_MNO2 = 0.15;        // mol，二氧化锰（13 g）
  var K0 = 2.6e-4;          // 反应速率常数
  var NAOH0 = 0.40;         // mol，尾气吸收液（200 mL × 2 mol/L）
  var HCL_CARRY = 0.055;    // 每生成 1 mol Cl₂ 夹带的 HCl
  var WASH1_PASS = 0.03;    // 饱和食盐水未能除尽的 HCl 比例
  var LEAK = 0.34;          // 未检漏时接口漏失的 Cl₂ 比例
  var SEP_RT = 0.08;        // 分液漏斗不加热：MnO₂ + 浓 HCl 常温反应的相对速率
  var TAU_FLASK = 1.4, TAU_WASH = 0.8;

  function Sim() { this.reset(); }

  /* ------------------------------------------------------------ 可调参数 */
  // 面板上的每一项都真的参与计算：改错了会有看得见的后果，而不是只改一个数字。
  Sim.DEFAULTS = {
    cHCl: 12.0,        // mol/L，盐酸浓度。低于 8 mol/L 时 MnO₂ 不反应（稀盐酸）
    nMnO2: 0.15,       // mol，二氧化锰用量（13 g）
    drip: 1.0,         // 滴加速率倍数
    heat: 1.0,         // 酒精灯火力倍数。低于 0.35 时烧不到反应温度
    cNaOH: 2.0,        // mol/L，尾气吸收液浓度
    vNaOH: 0.200,      // L，尾气吸收液体积
    tail: "funnel"     // funnel 倒扣漏斗 | tube 导管插入液面下 | none 不吸收
  };

  /* ------------------------------------------------------------ 后排工位时序（秒） */
  var T_PLATE = 1.0, T_IGN = 0.7, T_LOWER = 1.5, T_BURN = 6.5, T_WATER = 2.6, T_BACK = 1.4;
  var T_PURGE = 3.0, T_H2BURN = 7.0;
  var T_AG_MOVE = 1.8, T_AG_DROP = 1.6, T_AG_REACT = 2.6, T_AG_BACK = 1.3;

  function mkBurn() {
    return { stage: 0, t: 0, plate: 0, lit: false, flame: 0, drop: 0,
             burn: 0, smoke: 0, cl2: 1, water: 0, sol: 0, back: 0, done: false,
             hold: false, needWater: false, auto: false, inAir: false, failed: false };
  }

  Sim.prototype.reset = function () {
    this.t = 0;
    this.assembled = true;
    this.P = {};
    var d = Sim.DEFAULTS, k;
    for (k in d) this.P[k] = d[k];

    /* 试剂 */
    this.nMnO2 = 0;          // mol
    this.vSep = 0;           // 分液漏斗里的浓盐酸 L
    this.mno2Added = false;  // 药品是否已加入（试剂量会被耗尽，不能用余量判断）
    this.hclAdded = false;
    /* 做错的操作留下的真实状态：仿真照常算，后果自己出来 */
    this.mno2InSep = 0;      // mol，误倒进分液漏斗的二氧化锰
    this.hclInFlask = false; // 浓盐酸直接倒进了烧瓶（没经分液漏斗滴加）
    this.sepGas = 0;         // 漏斗里反应逸出的氯气累计 mol
    this.sepFlow = 0;        // 漏斗口逸出速率 mol/s（现象用）
    this.reactedSep = false; // 漏斗里真的发生过反应
    this.h2Blasts = 0;       // 氢气爆炸次数
    this.h2Blast = 0;        // 爆炸闪光 1 → 0
    this.airBurn = { na: false, cu: false, fe: false };  // 燃烧匙在空气里点的
    this.vFlask = 0;         // 烧瓶里的液体 L
    this.nHcl = 0;           // 烧瓶里的 HCl mol
    this.cockOpen = false;
    this.lampOn = false;
    this.T = 20;             // ℃
    this.reacted = false;
    this.diluteAcid = false; // 稀盐酸：MnO₂ 不反应
    this.weakHeat = false;   // 火力不足：烧不到反应温度
    this.suckback = 0;       // 尾气导管倒吸 0..1
    this.noTail = false;     // 没有尾气吸收装置

    /* 气路（各站气相里的 Cl₂，mol） */
    this.rate = 0;           // 产气速率 mol/s
    this.gFlask = 0;
    this.gWash1 = 0;
    this.gWash2 = 0;
    this.gCollect = 0;
    this.gProp = 0;
    this.flow = 0;           // 离开烧瓶的瞬时流量 mol/s
    this.collectFill = 0;
    this.propFill = 0;
    this.washPass = 0;       // 通过洗气瓶①的 Cl₂ 累计 mol
    this.doseProp = 0;       // 进入性质验证瓶的 Cl₂ 累计 mol
    this.hclGen = 0;
    this.hclOut = 0;
    this.leakLoss = 0;
    this.nAbsorbed = 0;
    this.naohLeft = this.P.cNaOH * this.P.vNaOH;
    this.escape = 0;

    /* 检漏 */
    this.leakChecked = false;
    this.leakBubbles = 0;
    this.leakHeat = false;
    this.leakMode = false;     // 检漏时升温更快，演示和按钮都不必等太久
    this.column = 0;         // 熄灯后导管里升起的液柱 0..1

    /* 现象 */
    this.dryBleach = 0;
    this.wetBleach = 0;
    this.kiBlue = 0;
    this.litmusRed = 0;
    this.litmusBleach = 0;
    this.fullTest = 0;
    this.testHeld = false;

    /* 气泡强度 0..1 */
    this.bubFlask = 0;
    this.bubWash1 = 0;
    this.bubWash2 = 0;
    this.bubTail = 0;
    this.tailFlow = 0;

    /* 结束顺序 */
    this.shutOrderOk = true;
    this.phase = "idle";
    this.done = false;

    /* 后排性质验证区 */
    this.r2 = {
      na: mkBurn(), cu: mkBurn(), fe: mkBurn(),
      h2: { stage: 0, t: 0, purge: 0, lit: false, flame: 0, burn: 0, cl2: 1, fog: 0, done: false },
      ag: { stage: 0, t: 0, move: 0, squeeze: 0, drops: 0, precip: 0, done: false }
    };
  };

  /* ------------------------------------------------------------ 参数 */
  Sim.prototype.setParam = function (k, v) {
    if (!(k in this.P)) return false;
    this.P[k] = v;
    if (k === "cNaOH" || k === "vNaOH") this.naohLeft = this.P.cNaOH * this.P.vNaOH;
    if (k === "tail") this.noTail = v === "none";
    return true;
  };

  /* ------------------------------------------------------------ 动作入口 */
  Sim.prototype.addMnO2 = function () {
    if (this.mno2Added) return false;
    this.nMnO2 = this.P.nMnO2;
    this.mno2Added = true;
    return true;
  };

  Sim.prototype.pourHCl = function () {
    if (this.hclAdded) return false;
    this.vSep = VHCL0;
    this.hclAdded = true;
    return true;
  };

  /* ---- 做错的操作：仿真不拦，照真实规律算后果 */
  // 二氧化锰倒进了分液漏斗：粉末留在漏斗里，烧瓶里没有反应物
  Sim.prototype.addMnO2ToSep = function () {
    if (this.mno2InSep > 1e-9 || this.mno2Added) return false;
    this.mno2InSep = this.P.nMnO2;
    return true;
  };

  // 浓盐酸直接倒进烧瓶：没有分液漏斗滴加，反应一旦开始就停不下来
  Sim.prototype.pourHClToFlask = function () {
    if (this.hclInFlask || this.hclAdded) return false;
    this.hclInFlask = true;
    this.vFlask += VHCL0;
    this.nHcl += VHCL0 * this.P.cHCl;
    return true;
  };

  // 空气没排尽就点燃氢气：氢气和空气混合后点燃会爆炸，瓶内气体重新混合
  Sim.prototype.h2Explode = function () {
    var s = this.r2.h2;
    if (s.stage !== 1 || s.purge >= 1) return false;
    this.h2Blasts++;
    this.h2Blast = 1;
    s.stage = 1; s.t = 0; s.purge = 0;
    s.lit = false; s.flame = 0; s.burn = 0; s.fog = 0.9;
    return true;
  };

  /* ---- 后排：金属在氯气中燃烧。kind = na | cu | fe */
  Sim.prototype.burn = function (kind) {
    var s = this.r2[kind];
    if (!s || s.stage !== 0) return false;
    s.stage = 1;
    s.t = 0;
    s.auto = true;          // 按钮 / 演示：整段自动演完，包括加水
    return true;
  };

  /* ---- 手动操作入口：玻璃片已经取下后，在瓶口点燃（停在瓶口，等学生把匙降下去） */
  Sim.prototype.burnIgnite = function (kind) {
    var s = this.r2[kind];
    if (!s || s.stage !== 0 || s.plate < 0.9) return false;
    s.stage = 2;
    s.t = 0;
    s.lit = true;
    s.hold = true;
    return true;
  };

  // 玻璃片还盖着就把燃烧匙点着了：匙在空气里，碰不到氯气。
  // 钠在空气里照样燃烧（黄焰、生成过氧化钠，没有白烟）；铜丝、铁丝在空气里点不着。
  Sim.prototype.burnIgniteAir = function (kind) {
    var s = this.r2[kind];
    if (!s || s.stage !== 0) return false;
    s.stage = 2;
    s.t = 0;
    s.inAir = true;
    s.hold = false;
    s.lit = kind === "na";
    this.airBurn[kind] = true;
    return true;
  };

  /* ---- 手动操作入口：把燃烧匙降进瓶里 */
  Sim.prototype.burnLower = function (kind) {
    var s = this.r2[kind];
    if (!s || s.stage !== 2) return false;
    s.hold = false;
    s.stage = 3;
    s.t = 0;
    return true;
  };

  /* ---- 手动操作入口：燃烧结束后用滴管加少量水 */
  Sim.prototype.addWater = function (kind) {
    var s = this.r2[kind];
    if (!s || s.stage !== 5 || !s.needWater) return false;
    s.needWater = false;
    s.t = 0;
    return true;
  };

  /* ---- 手动操作入口：滴管已经移到 NaCl 试管上方，挤胶头滴加 */
  Sim.prototype.agDrop = function () {
    var s = this.r2.ag;
    if (!s || s.stage !== 0) return false;
    s.move = 1;
    s.stage = 2;
    s.t = 0;
    return true;
  };

  /* ---- 后排：先通入氢气排尽空气，再点燃。顺序不能颠倒，否则会爆炸 */
  Sim.prototype.h2Purge = function () {
    var s = this.r2.h2;
    if (s.stage !== 0) return false;
    s.stage = 1;
    s.t = 0;
    return true;
  };

  Sim.prototype.h2Ignite = function () {
    var s = this.r2.h2;
    if (s.stage !== 1 || s.purge < 1) return false;
    s.stage = 2;
    s.t = 0;
    return true;
  };

  /* ---- 后排：氯离子检验 */
  Sim.prototype.agTest = function () {
    var s = this.r2.ag;
    if (s.stage !== 0) return false;
    s.stage = 1;
    s.t = 0;
    return true;
  };

  Sim.prototype.setCock = function (open) {
    if (open === this.cockOpen) return false;
    this.cockOpen = open;
    if (!open && this.reacted && this.lampOn) this.shutOrderOk = false;
    return true;
  };
  Sim.prototype.toggleCock = function () { return this.setCock(!this.cockOpen); };

  Sim.prototype.setLamp = function (on) {
    if (on === this.lampOn) return false;
    this.lampOn = on;
    if (!on) this.leakMode = false;
    return true;
  };
  Sim.prototype.toggleLamp = function () { return this.setLamp(!this.lampOn); };

  /* ------------------------------------------------------------ 几何查询 */
  Sim.prototype.flaskHeight = function () {
    return this.vFlask > 1e-6 ? AF.heightForVol(AF.FLASK_INNER, this.vFlask) : 0;
  };

  Sim.prototype.sepHeight = function () {
    if (this.vSep <= 1e-7) return AF.SEP_BODY_Y0;
    return AF.heightForVol(AF.SEP_INNER, VSEP_BODY + this.vSep);
  };

  Sim.prototype.hclRemovedFrac = function () {
    return this.hclGen > 1e-9 ? AF.clamp(1 - this.hclOut / this.hclGen, 0, 1) : 1;
  };

  Sim.prototype.leakFrac = function () { return this.leakChecked ? 0 : LEAK; };

  /* ------------------------------------------------------------------ tick */
  Sim.prototype.tick = function (dt) {
    if (dt <= 0) return;
    dt = Math.min(dt, 0.05);
    this.t += dt;

    /* ---- 温度：火力倍数直接决定能烧到多少度 */
    var tTarget = this.lampOn ? 20 + 72 * this.P.heat : 20;
    var tau = this.lampOn ? (this.leakMode ? 5 : 20) : 34;
    this.T += (tTarget - this.T) * (1 - Math.exp(-dt / tau));
    var fT = AF.smooth(32, 88, this.T);
    this.weakHeat = this.lampOn && this.P.heat < 0.35;

    /* ---- 分液漏斗滴加 */
    if (this.cockOpen && this.vSep > 1e-7) {
      var drip = Math.min(this.vSep, (0.0012 + 0.0008 * fT) * this.P.drip * dt);
      this.vSep -= drip;
      this.vFlask += drip;
      this.nHcl += drip * this.P.cHCl;
    }

    /* ---- 反应：MnO₂ + 4HCl(浓) —Δ→ MnCl₂ + Cl₂↑ + 2H₂O
     * 稀盐酸不反应：MnO₂ 只氧化浓盐酸里的 Cl⁻，所以浓度低于 8 mol/L 时速率归零。 */
    this.diluteAcid = this.P.cHCl < 8;
    var cH = this.vFlask > 1e-5 ? this.nHcl / this.vFlask : 0;
    var r = this.assembled && !this.diluteAcid ? K0 * this.nMnO2 * cH * fT : 0;
    if (r > 0) {
      var maxR = Math.min(this.nHcl / 4, this.nMnO2) / dt;
      if (r > maxR) r = maxR;
    }
    this.rate = r;
    if (r > 1e-7) this.reacted = true;
    this.nHcl = Math.max(0, this.nHcl - 4 * r * dt);
    this.nMnO2 = Math.max(0, this.nMnO2 - r * dt);
    this.hclGen += r * HCL_CARRY * dt;

    /* ---- 误把二氧化锰倒进了分液漏斗：漏斗不加热，常温下与浓盐酸缓慢反应，
     * 生成的氯气从漏斗口直接逸出到空气里，不经过后面的气路。 */
    var rSep = 0;
    if (this.mno2InSep > 1e-9 && this.vSep > 1e-7 && !this.diluteAcid) {
      rSep = K0 * this.mno2InSep * this.P.cHCl * SEP_RT * dt;
      rSep = Math.min(rSep, this.vSep * this.P.cHCl / 4, this.mno2InSep);
      this.vSep -= rSep * 4 / this.P.cHCl;
      this.mno2InSep -= rSep;
      this.sepGas += rSep;
      if (rSep > 1e-12) this.reactedSep = true;
    }
    this.sepFlow = AF.damp(this.sepFlow, dt > 0 ? rSep / dt : 0, 6, dt);
    this.h2Blast = Math.max(0, this.h2Blast - dt * 0.9);

    /* ---- 气路 */
    this.gFlask += r * dt;
    var out0 = this.gFlask / TAU_FLASK * dt;
    this.gFlask -= out0;
    var leak = this.leakFrac();
    var into1 = out0 * (1 - leak);
    this.leakLoss += out0 * leak;
    this.flow = AF.damp(this.flow, out0 / dt, 6, dt);

    this.gWash1 += into1;
    var out1 = this.gWash1 / TAU_WASH * dt;
    this.gWash1 -= out1;
    this.washPass += into1;
    this.hclOut += into1 * HCL_CARRY * WASH1_PASS;

    this.gWash2 += out1;
    var out2 = this.gWash2 / TAU_WASH * dt;
    this.gWash2 -= out2;

    // 集气瓶：向上排空气法，Cl₂ 从长导管进、空气从短导管出，先积满再通过
    var capC = VCOL / VM;
    this.gCollect += out2;
    var passC = 0;
    if (this.gCollect >= capC) { passC = this.gCollect - capC; this.gCollect = capC; }
    this.collectFill = AF.clamp(this.gCollect / capC, 0, 1);

    this.gProp += passC;
    this.doseProp += passC;
    var capP = VCOL / VM;
    var passP = 0;
    if (this.gProp >= capP) { passP = this.gProp - capP; this.gProp = capP; }
    this.propFill = AF.clamp(this.gProp / capP, 0, 1);

    // 尾气：Cl₂ + 2NaOH → NaCl + NaClO + H₂O
    this.noTail = this.P.tail === "none";
    var absorb = this.noTail ? 0 : Math.min(passP, this.naohLeft / 2);
    this.naohLeft -= absorb * 2;
    this.nAbsorbed += absorb;
    this.escape += passP - absorb;
    // 尾气流量（mol/s），与 dt 无关，供气泡强度用
    this.tailFlow = AF.damp(this.tailFlow || 0, dt > 0 ? passP / dt : 0, 6, dt);

    // 倒吸：导管直接插进液面下时，一旦停止通气、装置冷却，液面就会沿导管往回流。
    // 倒扣漏斗的口沿贴着液面，压强一降空气就从漏斗边缘补进来，所以不会倒吸。
    if (this.P.tail === "tube" && this.flow < 1e-6 && this.T < 60) {
      this.suckback = Math.min(1, this.suckback + dt * 0.45);
    } else if (this.flow > 1e-6) {
      this.suckback = Math.max(0, this.suckback - dt * 1.5);
    }

    /* ---- 检漏：瓶里只有空气时微热，气体膨胀，尾气漏斗边缘冒泡；熄灯后导管里升起液柱 */
    var noReagent = this.nMnO2 <= 0 && this.vFlask <= 1e-6;
    if (this.lampOn && noReagent && this.T > 26) {
      this.leakHeat = true;
      this.leakBubbles = AF.damp(this.leakBubbles, AF.smooth(26, 58, this.T), 3, dt);
    } else {
      this.leakBubbles = AF.damp(this.leakBubbles, 0, 4, dt);
    }
    if (this.leakHeat && !this.lampOn) {
      this.column = Math.min(1, this.column + dt * 0.7);
      if (this.column >= 0.98) this.leakChecked = true;
    } else if (!this.leakChecked && !this.lampOn) {
      this.column = Math.max(0, this.column - dt * 0.22);
    }
    // 开始产气后装置内压升高，液柱被压回漏斗口
    if (this.flow > 1e-6) this.column = Math.max(0, this.column - dt * 1.4);

    /* ---- 性质验证 */
    var d = this.doseProp;
    this.wetBleach = AF.smooth(0.003, 0.013, d);
    this.dryBleach = 0.012 * AF.smooth(0.006, 0.020, d);
    this.kiBlue = AF.smooth(0.0012, 0.006, d);
    this.litmusRed = AF.smooth(0.0008, 0.003, d);
    this.litmusBleach = AF.smooth(0.005, 0.016, d);

    // 验满：试纸放在集气瓶出口，只有瓶内充满、气体开始外逸时才会变蓝
    if (this.testHeld && this.collectFill > 0.9 && this.flow > 1e-6) {
      this.fullTest = Math.min(1, this.fullTest +
        dt * 0.85 * AF.smooth(0.9, 0.99, this.collectFill));
    }

    /* ---- 气泡强度 */
    this.bubFlask = this.rate > 1e-7 ? AF.clamp(0.25 + this.rate / 4.5e-4 * 0.75, 0, 1) : 0;
    this.bubWash1 = AF.clamp(this.gWash1 / 2.5e-4, 0, 1);
    this.bubWash2 = AF.clamp(this.gWash2 / 2.5e-4, 0, 1);
    this.bubTail = AF.clamp(this.tailFlow / 5.0e-4, 0, 1);

    /* ---- 阶段 */
    if (this.reacted && !this.lampOn && !this.cockOpen) {
      this.done = true;
      this.phase = "done";
    } else if (this.escape > 1e-4) {
      this.phase = "tail";
    } else if (this.reacted) {
      this.phase = "react";
    } else if (this.leakChecked) {
      this.phase = "checked";
    } else {
      this.phase = "idle";
    }

    this.tickRow2(dt);
  };

  /* ------------------------------------------------------------ 后排时序 */
  function tickBurn(s, kind, dt) {
    if (s.stage === 0 || s.stage === 6) return;
    s.t += dt;
    if (s.stage === 1) {                       // 取下玻璃片
      s.plate = Math.min(1, s.t / T_PLATE);
      if (s.t >= T_PLATE) { s.stage = 2; s.t = 0; }
    } else if (s.stage === 2) {                // 在瓶口上方点燃
      if (s.inAir) {
        // 玻璃片还盖着：匙在空气里。铜丝、铁丝点不着；钠在空气里烧完（黄焰、无白烟）
        if (kind !== "na") {
          if (s.t >= T_IGN) { s.lit = false; s.flame = 0; s.stage = 6; s.t = 0; s.done = true; s.failed = true; }
          return;
        }
        s.lit = true;
        s.flame = Math.min(1, s.t / T_IGN);
        if (s.t >= T_IGN) { s.stage = 4; s.t = 0; }
        return;
      }
      s.lit = true;
      s.flame = Math.min(1, s.t / T_IGN);
      if (s.hold) { s.t = Math.min(s.t, T_IGN); return; }   // 手动：停在瓶口等学生降匙
      if (s.t >= T_IGN) { s.stage = 3; s.t = 0; }
    } else if (s.stage === 3) {                // 伸入瓶中
      s.drop = Math.max(s.drop, AF.smooth(0, 1, s.t / T_LOWER));
      if (s.t >= T_LOWER) { s.drop = 1; s.stage = 4; s.t = 0; }
    } else if (s.stage === 4) {                // 燃烧
      var k = Math.min(1, s.t / T_BURN);
      s.burn = k;
      s.smoke = s.inAir ? 0 : AF.smooth(0, 0.35, k) * (1 - 0.30 * AF.smooth(0.85, 1, k));
      s.cl2 = s.inAir ? 1 : 1 - AF.smooth(0.05, 0.75, k);
      s.flame = 1 - AF.smooth(0.90, 1, k);
      if (s.t >= T_BURN) {
        s.flame = 0;
        s.stage = kind === "na" ? 6 : 5;
        s.t = 0;
        if (s.stage === 6) s.done = true;
        else s.needWater = true;               // 手动：等学生用滴管加水
      }
    } else if (s.stage === 5) {                // 加少量水，固体产物溶解；滴管再原路放回
      if (s.needWater && !s.auto) return;
      s.water = Math.max(s.water, AF.smooth(0, 1, s.t / T_WATER));
      s.sol = AF.smooth(0.15, 1, s.t / T_WATER);
      s.smoke = 0.70 * (1 - AF.smooth(0, 0.7, s.t / T_WATER));
      if (s.t >= T_WATER) {
        s.back = Math.min(1, (s.t - T_WATER) / T_BACK);
        if (s.back >= 1) { s.back = 1; s.stage = 6; s.t = 0; s.done = true; }
      }
    }
  }

  Sim.prototype.tickRow2 = function (dt) {
    var r2 = this.r2, s;
    tickBurn(r2.na, "na", dt);
    tickBurn(r2.cu, "cu", dt);
    tickBurn(r2.fe, "fe", dt);

    /* 氢气在氯气中燃烧：先通氢排空气，再点燃 */
    s = r2.h2;
    if (s.stage === 1) {
      // 排尽空气后停在这里等学生点火：不能自动进入点燃阶段
      s.t += dt;
      s.purge = Math.min(1, s.t / T_PURGE);
      s.fog = Math.max(0, s.fog - dt * 0.4);    // 爆炸留下的白雾慢慢散
    } else if (s.stage === 2) {
      s.t += dt;
      s.lit = true;
      s.flame = Math.min(1, s.t / 0.5);
      if (s.t >= 0.5) { s.stage = 3; s.t = 0; }
    } else if (s.stage === 3) {
      s.t += dt;
      var k = Math.min(1, s.t / T_H2BURN);
      s.burn = k;
      s.cl2 = 1 - AF.smooth(0.10, 0.80, k);
      s.fog = AF.smooth(0, 0.30, k);
      s.flame = 1 - AF.smooth(0.92, 1, k);
      if (s.t >= T_H2BURN) { s.flame = 0; s.stage = 4; s.t = 0; s.done = true; }
    } else if (s.stage === 4) {
      s.t += dt;
      s.fog = Math.max(0.45, s.fog - dt * 0.05);   // 瓶口的盐酸白雾慢慢散
    }

    /* 氯离子检验：滴管移到 NaCl 试管上方，滴入 AgNO₃ */
    s = r2.ag;
    if (s.stage === 1) {
      s.t += dt;
      s.move = AF.smooth(0, 1, s.t / T_AG_MOVE);
      if (s.t >= T_AG_MOVE) { s.stage = 2; s.t = 0; }
    } else if (s.stage === 2) {
      s.t += dt;
      s.squeeze = Math.sin(Math.PI * Math.min(1, s.t / T_AG_DROP));
      s.drops = Math.min(3, Math.floor(s.t / T_AG_DROP * 3 + 0.001) + 1);
      if (s.t >= T_AG_DROP) { s.stage = 3; s.t = 0; s.squeeze = 0; }
    } else if (s.stage === 3) {
      s.t += dt;
      s.precip = AF.smooth(0, 1, s.t / T_AG_REACT);
      if (s.t >= T_AG_REACT) { s.stage = 4; s.t = 0; }
    } else if (s.stage === 4) {
      s.t += dt;
      s.move = 1 - AF.smooth(0, 1, s.t / T_AG_BACK);
      if (s.t >= T_AG_BACK) { s.move = 0; s.stage = 5; s.done = true; }
    }
  };

  /* 后排正在进行的动作（给界面用） */
  Sim.prototype.row2Busy = function () {
    var r2 = this.r2;
    return r2.na.stage > 0 && r2.na.stage < 6 ||
           r2.cu.stage > 0 && r2.cu.stage < 6 ||
           r2.fe.stage > 0 && r2.fe.stage < 6 ||
           (r2.h2.stage > 0 && r2.h2.stage < 4 && !(r2.h2.stage === 1 && r2.h2.purge >= 1)) ||
           (r2.ag.stage > 0 && r2.ag.stage < 5);
  };

  Sim.prototype.caption = function () {
    if (this.diluteAcid && this.hclAdded) {
      return "稀盐酸不能被 MnO₂ 氧化：把盐酸浓度调回 8 mol/L 以上。";
    }
    if (this.weakHeat) return "火力不足，烧不到反应温度：调高酒精灯火力。";
    if (this.noTail && this.reacted) {
      return "没有尾气吸收装置，氯气正在直接排入空气！";
    }
    if (this.suckback > 0.15) {
      return "停止通气后装置冷却，吸收液沿导管倒吸！改用倒扣漏斗。";
    }
    if (this.phase === "done") return "实验结束：酒精灯已熄灭，分液漏斗活塞已关闭。";
    if (this.phase === "tail") return "尾气吸收液已耗尽，氯气正在逸出！";
    if (this.phase === "react") {
      if (this.collectFill < 0.98) return "氯气经洗气瓶除杂、干燥后，正在集气瓶里自下而上充气。";
      if (this.propFill < 0.98) return "集气瓶已充满，氯气进入性质验证瓶。";
      return "氯气通过性质验证瓶后进入 NaOH 溶液被吸收。";
    }
    if (this.phase === "checked") return "气密性良好。接下来加入二氧化锰和浓盐酸。";
    return "先检查装置气密性，再加药品。";
  };

  /* ------------------------------------------------------------ 存档 / 读档
     「重置这一步」用：把整个仿真状态原样存下来，再原样放回去。 */
  function clone(v) {
    return (v && typeof v === "object") ? JSON.parse(JSON.stringify(v)) : v;
  }
  Sim.prototype.snapshot = function () {
    var o = {};
    for (var k in this) {
      if (typeof this[k] === "function") continue;
      o[k] = clone(this[k]);
    }
    return o;
  };
  Sim.prototype.restore = function (o) {
    if (!o) return;
    for (var k in o) this[k] = clone(o[k]);
  };

  Sim.VFLASK = VFLASK;
  Sim.VWASH = VWASH;
  Sim.VWASH_LIQ = VWASH_LIQ;
  Sim.VCOL = VCOL;
  Sim.VBEAKER_LIQ = VBEAKER_LIQ;
  Sim.VM = VM;
  Sim.NAOH0 = NAOH0;
  Sim.WASH_LEVEL = WASH_LEVEL;
  Sim.BEAKER_LEVEL = BEAKER_LEVEL;

  AF.Sim = Sim;
})(window.AF);
