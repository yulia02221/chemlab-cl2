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
  var TAU_FLASK = 1.4, TAU_WASH = 0.8;

  function Sim() { this.reset(); }

  Sim.prototype.reset = function () {
    this.t = 0;
    this.assembled = true;

    /* 试剂 */
    this.nMnO2 = 0;          // mol
    this.vSep = 0;           // 分液漏斗里的浓盐酸 L
    this.mno2Added = false;  // 药品是否已加入（试剂量会被耗尽，不能用余量判断）
    this.hclAdded = false;
    this.vFlask = 0;         // 烧瓶里的液体 L
    this.nHcl = 0;           // 烧瓶里的 HCl mol
    this.cockOpen = false;
    this.lampOn = false;
    this.T = 20;             // ℃
    this.reacted = false;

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
    this.naohLeft = NAOH0;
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
  };

  /* ------------------------------------------------------------ 动作入口 */
  Sim.prototype.addMnO2 = function () {
    if (this.mno2Added) return false;
    this.nMnO2 = N_MNO2;
    this.mno2Added = true;
    return true;
  };

  Sim.prototype.pourHCl = function () {
    if (this.hclAdded) return false;
    this.vSep = VHCL0;
    this.hclAdded = true;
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

    /* ---- 温度 */
    var tTarget = this.lampOn ? 92 : 20;
    var tau = this.lampOn ? (this.leakMode ? 5 : 20) : 34;
    this.T += (tTarget - this.T) * (1 - Math.exp(-dt / tau));
    var fT = AF.smooth(32, 88, this.T);

    /* ---- 分液漏斗滴加 */
    if (this.cockOpen && this.vSep > 1e-7) {
      var drip = Math.min(this.vSep, (0.0012 + 0.0008 * fT) * dt);
      this.vSep -= drip;
      this.vFlask += drip;
      this.nHcl += drip * CHCL;
    }

    /* ---- 反应：MnO₂ + 4HCl(浓) —Δ→ MnCl₂ + Cl₂↑ + 2H₂O */
    var cH = this.vFlask > 1e-5 ? this.nHcl / this.vFlask : 0;
    var r = this.assembled ? K0 * this.nMnO2 * cH * fT : 0;
    if (r > 0) {
      var maxR = Math.min(this.nHcl / 4, this.nMnO2) / dt;
      if (r > maxR) r = maxR;
    }
    this.rate = r;
    if (r > 1e-7) this.reacted = true;
    this.nHcl = Math.max(0, this.nHcl - 4 * r * dt);
    this.nMnO2 = Math.max(0, this.nMnO2 - r * dt);
    this.hclGen += r * HCL_CARRY * dt;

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
    var absorb = Math.min(passP, this.naohLeft / 2);
    this.naohLeft -= absorb * 2;
    this.nAbsorbed += absorb;
    this.escape += passP - absorb;
    // 尾气流量（mol/s），与 dt 无关，供气泡强度用
    this.tailFlow = AF.damp(this.tailFlow || 0, dt > 0 ? passP / dt : 0, 6, dt);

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
  };

  Sim.prototype.caption = function () {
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
