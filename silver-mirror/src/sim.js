/* sim.js — 乙醛的银镜反应：物理 / 化学状态引擎
 *
 * 单位：升、厘米、秒、摩尔。温度 ℃。
 * 面板上的每一个参数都接进这里的物理量本身，不是只改显示数字。
 * 做错的操作（没洗试管、氨水过量、直接加热、加热时振荡……）仿真照常算，
 * 后果由下面的模型自己出来，不靠界面拦截。 */
window.AF = window.AF || {};
(function (AF) {
  "use strict";

  /* ------------------------------------------------------------ 常数 */
  var DROP = 0.05;            // mL，一滴的体积（标准胶头滴管约 20 滴 / mL）
  var M_AGNO3 = 169.87;       // g/mol
  var M_NH3 = 17.03;          // g/mol（氨水浓度按 NH₃ 计）
  var M_CHO = 44.05;          // g/mol，乙醛
  var RHO_CHO = 0.783;        // g/mL
  var VBATH = 0.250;          // L，水浴里的水量
  var T_AMB = 20;             // 室温 ℃
  var K_REACT = 0.055;        // 1/s，银镜反应速率常数（70 ℃、4 滴乙醛时约 25 s 走完 63%）
  var V_NAOH = 0.002;         // L，碱洗时倒入的稀 NaOH
  var V_RINSE = 0.003;        // L，水洗时倒入的蒸馏水

  var BATH_LEVEL = AF.heightForVol(AF.BK_INNER, VBATH);   // 水浴液面（烧杯局部 y）

  function Sim() { this.reset(); }

  /* ------------------------------------------------------------ 可调参数 */
  Sim.DEFAULTS = {
    cAgNO3: 2.0,    // %（g/100 mL）。硝酸银浓度：越稀银越少，银镜越薄
    vAgNO3: 1.0,    // mL，硝酸银用量
    cNH3: 2.0,      // %（以 NH₃ 计），稀氨水浓度：决定"沉淀恰好溶解"要滴几滴
    vCHO: 3,          // 滴，乙醛用量（教材 3 滴）：太少反应慢，太多银镜发黑
    heat: 1.0       // 酒精灯火力倍数：决定水浴能烧到多少度
  };

  /* ------------------------------------------------------------ 复位 */
  Sim.prototype.reset = function () {
    this.t = 0;
    this.assembled = true;
    this.P = {};
    var d = Sim.DEFAULTS, k;
    for (k in d) this.P[k] = d[k];

    /* 试管洁净度：0 未洗 → 1 只碱洗过 → 2 碱洗 + 水洗（合格） */
    this.clean = 0;
    this.naohWashed = false;
    this.rinsed = false;
    this.dumps = 0;

    /* 试管里的东西 */
    this.vTube = 0;         // L，试管内液体总体积
    this.nAg = 0;           // mol，已加入的银（Ag⁺）总量
    this.vAg = 0;           // L
    this.agAdded = false;
    this.nNH3 = 0;          // mol，已加入的 NH₃ 总量
    this.vNH3 = 0;          // L
    this.nh3Added = false;
    this.nCHO = 0;          // mol，已加入的乙醛
    this.vCHO = 0;          // L
    this.choAdded = false;

    /* 银的去向（mol Ag） */
    this.precip = 0;        // 以 Ag₂O 棕色沉淀存在
    this.nComplex = 0;      // 以 [Ag(NH₃)₂]⁺ 存在（只有它能被乙醛还原）
    this.nAgFree = 0;       // 游离 Ag⁺
    this.nAgCl = 0;         // 被盐酸破坏生成的 AgCl
    this.nNH3Free = 0;      // 过量的游离 NH₃
    this.nReacted = 0;      // 已被乙醛还原的银
    this.nMirror = 0;       // 其中沉积在管壁上的银镜
    this.nPowder = 0;       // 其中变成黑色银粉的银

    /* 三支滴管里各有多少液体（mL）。硝酸银和乙醛滴管里预装的是参数设定的量；
       氨水滴管里是 1.2 mL，滴多少由学生自己控制。 */
    this.dropFill = { ag: this.P.vAgNO3, nh3: 1.2, cho: this.P.vCHO * DROP };

    /* 做错的操作留下的真实状态 */
    this.shook = false;     // 加完乙醛后振荡过
    this.shakeHeat = 0;     // 加热时振荡对银镜的破坏 0..1
    this.directHeat = false;// 用火焰直接烧试管
    this.decomposed = 0;    // 直接加热把银氨溶液破坏掉的比例 0..1
    this.alkaliHit = false; // 碱液倒进了已有硝酸银的试管
    this.acidHit = false;   // 盐酸倒进了银氨溶液

    /* 水浴 */
    this.lampOn = false;
    this.inBath = false;
    this.T = T_AMB;         // 水浴温度
    this.Ttube = T_AMB;     // 试管内液体温度
    this.boiled = 0;        // 水浴沸腾程度 0..1
    this.overheat = 0;      // 过热累计 0..1

    /* 废液缸 */
    this.vWaste = 0;        // L
    this.wasteAg = 0;       // mol
    this.wasteTreated = false;

    /* 现象驱动量（vfx / 界面只读这些） */
    this.mirror = 0;        // 银镜覆盖度 0..1
    this.powder = 0;        // 黑色银粉 0..1
    this.mirrorQ = 0;       // 银镜质量 0..1（1 = 光亮银镜，0 = 全是银粉）
    this.precipK = 0;       // 棕色沉淀量 0..1（相对已加入的银）
    this.steam = 0;         // 水浴上方的水汽 0..1
    this.bubBath = 0;       // 水浴沸腾气泡 0..1
    this.reacted = false;
    this.reactDone = false;
    this.phase = "idle";
    this.done = false;
  };

  /* ------------------------------------------------------------ 参数 */
  Sim.prototype.setParam = function (k, v) {
    if (!(k in this.P)) return false;
    this.P[k] = v;
    // 药品还没加进试管时，滴管里预装的量跟着参数走
    if (k === "vAgNO3" && !this.agAdded) this.dropFill.ag = v;
    if (k === "vCHO" && !this.choAdded) this.dropFill.cho = v * DROP;
    return true;
  };

  // 浓度换算：% → mol/L
  Sim.prototype.cAg = function () { return this.P.cAgNO3 * 10 / M_AGNO3; };
  Sim.prototype.cNH3mol = function () { return this.P.cNH3 * 10 / M_NH3; };
  // 参数对应的银量上限（银镜覆盖度以它为分母：调稀硝酸银，银镜就真的变薄）
  Sim.prototype.nAgMax = function () { return this.P.vAgNO3 / 1000 * this.cAg(); };
  // 沉淀恰好溶解需要的氨水体积（L）：Ag⁺ 先被 1 分子 NH₃ 沉淀成 Ag₂O，再被 2 分子 NH₃ 络合
  Sim.prototype.vNH3Eq = function () {
    var n = this.nAg > 0 ? this.nAg : this.nAgMax();
    return 3 * n / this.cNH3mol();
  };
  Sim.prototype.eqDrops = function () { return Math.ceil(this.vNH3Eq() * 1000 / DROP - 1e-6); };

  /* ------------------------------------------------------------ 银的形态分配
     总量守恒：已加入的银 = 沉淀 + 络离子 + 游离 Ag⁺ + AgCl + 已还原的银。
     氨水先沉淀（1 NH₃ / Ag⁺），再络合（2 NH₃ / Ag⁺），所以 x = nNH₃ / nAg：
       x ≤ 1        全部是棕色沉淀（Ag₂O），没有络离子
       1 < x < 3    沉淀正在溶解
       x ≥ 3        沉淀恰好溶解完，x = 3 就是"恰好溶解"的终点 */
  Sim.prototype.rebalance = function () {
    var nAg = this.nAg - this.nReacted - this.nAgCl;
    var nNH3 = this.nNH3;
    if (nAg <= 1e-12) {
      this.precip = 0; this.nComplex = 0; this.nAgFree = 0;
      this.nNH3Free = Math.max(0, nNH3);
      return;
    }
    var x = nNH3 / nAg;
    if (x <= 1) {
      this.precip = nNH3;
      this.nAgFree = nAg - nNH3;
      this.nComplex = 0;
      this.nNH3Free = 0;
    } else if (x < 3) {
      this.precip = nAg * (3 - x) / 2;
      this.nComplex = nAg * (x - 1) / 2;
      this.nAgFree = 0;
      this.nNH3Free = 0;
    } else {
      this.precip = 0;
      this.nComplex = nAg;
      this.nAgFree = 0;
      this.nNH3Free = nNH3 - 3 * nAg;
    }
  };

  /* ------------------------------------------------------------ 动作入口 */
  // 碱洗：倒入稀 NaOH 溶液
  Sim.prototype.addNaOH = function () {
    if (this.naohWashed) return false;
    this.naohWashed = true;
    this.vTube += V_NAOH;
    // 探索模式：试管里已经有硝酸银时倒碱，Ag⁺ 全部被沉淀成 Ag₂O —— 银镜做不成
    if (this.nAg > 0) {
      this.alkaliHit = true;
      this.nAgCl += this.nAg - this.nReacted;
      this.rebalance();
    }
    return true;
  };

  // 水洗：倒入蒸馏水
  Sim.prototype.addWater = function () {
    if (this.rinsed) return false;
    this.rinsed = true;
    this.vTube += V_RINSE;
    return true;
  };

  // 倒掉：把试管里的液体全部倒进废液缸
  Sim.prototype.dump = function () {
    if (this.vTube <= 1e-9) return false;
    this.vWaste += this.vTube;
    this.wasteAg += this.nAg;
    this.vTube = 0;
    this.nAg = 0; this.nNH3 = 0; this.nCHO = 0;
    this.vAg = 0; this.vNH3 = 0; this.vCHO = 0;
    this.precip = 0; this.nComplex = 0; this.nAgFree = 0; this.nNH3Free = 0;
    this.nAgCl = 0; this.nReacted = 0; this.nMirror = 0; this.nPowder = 0;
    this.dumps++;
    if (this.naohWashed && this.rinsed && this.dumps >= 2) this.clean = 2;
    else if (this.naohWashed) this.clean = 1;
    return true;
  };

  // 硝酸银滴管滴一滴
  Sim.prototype.dropAg = function () {
    if (this.dropFill.ag < DROP - 1e-9) return false;
    var v = DROP / 1000;
    this.dropFill.ag -= DROP;
    this.vAg += v;
    this.vTube += v;
    this.nAg += v * this.cAg();
    this.agAdded = true;
    this.rebalance();
    return true;
  };

  // 稀氨水滴一滴（学生自己控制滴数：滴到棕色沉淀恰好溶解为止）
  Sim.prototype.dropNH3 = function () {
    if (this.dropFill.nh3 < DROP - 1e-9) return false;
    var v = DROP / 1000;
    this.dropFill.nh3 -= DROP;
    this.vNH3 += v;
    this.vTube += v;
    this.nNH3 += v * this.cNH3mol();
    this.nh3Added = true;
    this.rebalance();
    return true;
  };

  // 乙醛滴管滴一滴（滴管里预装的是参数设定的滴数）
  Sim.prototype.dropCHO = function () {
    if (this.dropFill.cho < DROP - 1e-9) return false;
    var v = DROP / 1000;
    this.dropFill.cho -= DROP;
    this.vCHO += v;
    this.vTube += v;
    this.nCHO += v * 1000 * RHO_CHO / M_CHO;
    this.choAdded = true;
    return true;
  };

  // 探索模式：把滴管里的液体滴进废液缸（加错容器，药品拿不回来了）
  Sim.prototype.dropToWaste = function (kind) {
    if (this.dropFill[kind] < DROP - 1e-9) return false;
    this.dropFill[kind] -= DROP;
    this.vWaste += DROP / 1000;
    if (kind === "ag") this.wasteAg += DROP / 1000 * this.cAg();
    return true;
  };

  // 振荡试管
  Sim.prototype.shake = function () {    if (this.vTube <= 1e-9) return false;
    if (this.inBath && this.T > 40) {
      // 加热时振荡：已经长出来的银镜被晃散，之后沉积的银也贴不住管壁
      this.shakeHeat = Math.min(1, this.shakeHeat + 0.34);
      return true;
    }
    this.shook = true;
    return true;
  };

  // 盐酸倒进试管（探索模式做错）：[Ag(NH₃)₂]OH 被破坏，生成 AgCl 沉淀
  Sim.prototype.addHClToTube = function () {
    if (this.nAg <= 0) return false;
    this.acidHit = true;
    this.nAgCl += this.nAg - this.nReacted;
    this.nNH3 = Math.max(0, this.nNH3 - 2 * this.nComplex);
    this.rebalance();
    this.vTube += 0.002;
    return true;
  };

  // 废液处理：往废液缸里倒稀盐酸，破坏残留的银氨溶液
  Sim.prototype.treatWaste = function () {
    if (this.wasteTreated) return false;
    this.wasteTreated = true;
    this.vWaste += 0.002;
    return true;
  };

  Sim.prototype.setLamp = function (on) {
    if (on === this.lampOn) return false;
    this.lampOn = on;
    return true;
  };
  Sim.prototype.toggleLamp = function () { return this.setLamp(!this.lampOn); };

  Sim.prototype.setBath = function (inBath) {
    if (inBath === this.inBath) return false;
    this.inBath = inBath;
    return true;
  };

  // 用火焰直接烧试管（探索模式）：银氨溶液受热分解，氨挥发，析出黑色银粉
  Sim.prototype.setDirectHeat = function (on) {
    if (on === this.directHeat) return false;
    this.directHeat = on;
    return true;
  };

  /* ------------------------------------------------------------ 过量与质量 */
  // 氨水过量程度 0..1：滴到"沉淀恰好溶解"那一滴不算过量（终点本身就要多半滴到一滴），
  // 之后再超过 0.25 mL（5 滴）算满
  Sim.prototype.nh3Over = function () {
    if (!this.agAdded) return 0;
    var over = this.vNH3 - this.vNH3Eq() - 0.00006;
    return AF.clamp(over / 0.00025, 0, 1);
  };
  // 乙醛过量程度 0..1：超过 5 滴开始发黑，8 滴算满
  Sim.prototype.choOver = function () {
    return AF.clamp((this.vCHO * 1000 / DROP - 5) / 3, 0, 1);
  };

  // 银镜质量：1 = 光亮银镜；越低越接近"黑色银粉"
  Sim.prototype.quality = function () {
    var q = [0.12, 0.55, 1.0][this.clean];                 // 试管不干净：银镜长不成
    q *= 1 - 0.75 * AF.smooth(0, 1, this.shakeHeat);      // 加热时振荡
    q *= 1 - 0.55 * this.nh3Over();                       // 氨水过量
    q *= 1 - 0.55 * this.choOver();                       // 乙醛过量
    q *= 1 - 0.80 * AF.smooth(88, 100, this.Ttube);       // 水浴过热 / 沸腾
    q *= 1 - this.decomposed;                             // 直接加热
    return AF.clamp(q, 0, 1);
  };

  /* ------------------------------------------------------------ 几何查询 */
  Sim.prototype.tubeHeight = function () {
    return this.vTube > 1e-7 ? AF.heightForVol(AF.TUBE_INNER, this.vTube) : 0;
  };
  Sim.prototype.wasteHeight = function () {
    return this.vWaste > 1e-7 ? AF.heightForVol(AF.WB_INNER, this.vWaste / 1.25 / 1.25 / 1.25) : 0;
  };
  Sim.prototype.convFrac = function () {
    var tot = this.nAg > 0 ? this.nAg : this.nAgMax();
    return tot > 0 ? AF.clamp(this.nReacted / tot, 0, 1) : 0;
  };

  /* ------------------------------------------------------------------ tick */
  Sim.prototype.tick = function (dt) {
    if (dt <= 0) return;
    dt = Math.min(dt, 0.05);
    this.t += dt;

    /* ---- 水浴温度：火力倍数直接决定能烧到多少度 */
    var tTarget = this.lampOn ? T_AMB + 52 * this.P.heat : T_AMB;
    if (tTarget > 100) tTarget = 100;
    var tau = this.lampOn ? 16 : 30;
    this.T += (tTarget - this.T) * (1 - Math.exp(-dt / tau));
    this.boiled = AF.smooth(94, 100, this.T);
    this.steam = AF.smooth(56, 92, this.T);

    /* ---- 试管内液体温度：放在水浴里才跟着水浴升 */
    var tT = this.inBath ? this.T : (this.directHeat ? 168 : T_AMB);
    var tauT = this.inBath ? 5 : (this.directHeat ? 2.4 : 18);
    this.Ttube += (tT - this.Ttube) * (1 - Math.exp(-dt / tauT));

    /* ---- 直接加热：银氨溶液分解 */
    if (this.directHeat && this.nComplex > 1e-12) {
      var dq = Math.min(this.nComplex, this.nComplex * 0.9 * dt);
      this.nComplex -= dq;
      this.nReacted += dq;
      this.nPowder += dq;                 // 分解出来的银是黑色银粉，不是银镜
      this.nNH3 = Math.max(0, this.nNH3 - 2 * dq);   // 氨挥发
      this.decomposed = Math.min(1, this.decomposed + dt * 0.45);
      this.rebalance();
    }

    /* ---- 银镜反应：CH₃CHO + 2[Ag(NH₃)₂]OH —水浴→ CH₃COONH₄ + 2Ag↓ + 3NH₃ + H₂O
     * 只有络合态的银能被还原；速率与乙醛浓度、银氨络离子浓度、温度都有关。 */
    var fT = AF.smooth(36, 66, this.Ttube);
    var r = 0;
    if (this.assembled && this.nComplex > 1e-12 && this.nCHO > 1e-9 && !this.directHeat) {
      var cCHO = this.nCHO / Math.max(1e-6, this.vTube) * 1000;      // mol/L
      r = K_REACT * this.nComplex * fT * (cCHO / (cCHO + 0.8));
      r = Math.min(r, this.nComplex / dt);
    }
    if (r > 1e-11) {
      var d = r * dt;
      var q = this.quality();
      this.nComplex -= d;
      this.nReacted += d;
      this.nMirror += d * q;
      this.nPowder += d * (1 - q);
      this.nCHO = Math.max(0, this.nCHO - d / 2);
      this.reacted = true;
      this.rebalance();
    }

    /* ---- 过热累计：水浴烧到沸腾，银镜会发黑 */
    if (this.inBath && this.Ttube > 90) {
      this.overheat = Math.min(1, this.overheat + dt * 0.25);
    }

    /* ---- 现象驱动量 */
    var nMax = this.nAgMax();
    this.mirror = nMax > 0 ? AF.clamp(this.nMirror / nMax, 0, 1) : 0;
    this.powder = nMax > 0 ? AF.clamp(this.nPowder / nMax, 0, 1) : 0;
    this.mirrorQ = this.quality();
    var nAgNow = this.nAg > 0 ? this.nAg : 1;
    this.precipK = AF.clamp((this.precip + this.nAgCl) / nAgNow, 0, 1);
    this.bubBath = this.boiled;

    if (this.reacted && !this.reactDone && this.nComplex <= 0.05 * this.nAg) {
      this.reactDone = true;      // 银离子转化 95% 以上就算反应完成
      this.phase = "reacted";
    }

    /* ---- 阶段 */
    if (this.done) this.phase = "done";
    else if (this.reactDone) this.phase = "reacted";
    else if (this.reacted) this.phase = "react";
    else if (this.inBath && this.lampOn) this.phase = "bath";
    else if (this.agAdded) this.phase = "reagent";
    else if (this.naohWashed || this.rinsed) this.phase = "wash";
    else this.phase = "idle";
  };

  /* ------------------------------------------------------------ 结论 */
  // 银镜做成了没有：管壁上有光亮的银镜
  Sim.prototype.mirrorOk = function () {
    return this.reactDone && this.mirror >= 0.55 && this.mirrorQ >= 0.6;
  };

  Sim.prototype.caption = function () {
    if (this.phase === "done") return "实验结束。";
    if (this.reactDone) {
      if (this.mirrorOk()) return "试管内壁出现光亮的银镜。";
      return "没有形成光亮的银镜：管壁发黑，溶液里有黑色银粉。";
    }
    if (this.phase === "react") return "银镜反应正在进行：银正在试管内壁沉积。";
    if (this.phase === "bath") {
      if (this.T < 45) return "水浴正在升温……";
      return "水浴温度已够，保持静置，不要振荡试管。";
    }
    if (this.phase === "reagent") {
      if (this.precip > 1e-9) return "溶液里有棕色沉淀：继续滴加稀氨水，直到沉淀恰好溶解。";
      if (this.agAdded && this.nh3Added && this.nComplex > 0) return "银氨溶液配好了：加入乙醛并振荡均匀。";
      if (this.agAdded) return "硝酸银已加入：逐滴加入稀氨水。";
    }
    if (this.phase === "wash") return "洗涤试管：先用稀 NaOH 润洗，再用蒸馏水冲洗。";
    return "先洗涤试管，再配制银氨溶液。";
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

  Sim.DROP = DROP;
  Sim.VBATH = VBATH;
  Sim.BATH_LEVEL = BATH_LEVEL;
  Sim.V_NAOH = V_NAOH;
  Sim.V_RINSE = V_RINSE;
  Sim.T_AMB = T_AMB;

  AF.Sim = Sim;
})(window.AF);
