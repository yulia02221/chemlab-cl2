/* sim.js — 仿真模型：升温、沸腾、FeCl₃ 水解成胶、聚沉、丁达尔散射
   每一个量都对应一个真实的化学量；参数面板里改的东西会真的改变结果。
   现象由 vfx.js 照着这里的状态画出来，读数与曲线也读的是同一份数据。 */
window.AF = window.AF || {};
(function (AF) {
  "use strict";

  var DROP_ML = 0.05;        // 一滴饱和 FeCl₃ 溶液约 0.05 mL
  var WATER_TARGET = 40;     // 实验要求：100 mL 烧杯里加 40 mL 蒸馏水
  var T_BOIL = 100;
  var T_ROOM = 20;

  var DEFAULTS = {
    heat: 1.0,               // 酒精灯火力倍数
    waterKind: "distilled",  // distilled | tap
    fecl3Conc: "saturated",  // saturated | dilute
    laserColor: "red"        // red | green | violet
  };

  var SCALARS = [
    "t", "water", "drops", "T", "lampOn", "capped", "boil", "preBoil", "steam",
    "wallDrops", "colloid", "floc", "stir", "overheat", "dripCold", "moveHot",
    "beakerOnBench", "dropperLevel", "laserOn", "laserTarget", "beamT", "phase"
  ];

  function Sim() {
    this.P = {};
    this.seen = {};
    this.scatter = {};
    this.reset();
  }

  Sim.prototype.reset = function () {
    this.t = 0;
    for (var k in DEFAULTS) this.P[k] = DEFAULTS[k];
    this.water = 0;            // 已加入的蒸馏水 / mL
    this.drops = 0;            // 已滴入的 FeCl₃ 滴数
    this.T = T_ROOM;           // 液体温度 / ℃
    this.lampOn = false;
    this.capped = true;        // 灯帽是否盖在灯上
    this.boil = 0;             // 沸腾剧烈程度 0..1
    this.preBoil = 0;          // 沸腾前杯底小气泡 0..1
    this.steam = 0;            // 杯口白汽 0..1
    this.wallDrops = 0;        // 液面以上内壁的水珠 0..1
    this.colloid = 0;          // 成胶进度 0..1
    this.floc = 0;             // 聚沉程度 0..1
    this.stir = 0;             // 玻璃棒累计搅拌量
    this.overheat = 0;         // 呈红褐色后继续加热的秒数
    this.dripCold = 0;         // 水没沸腾时滴入的滴数
    this.moveHot = false;      // 灯没熄灭就端走烧杯
    this.beakerOnBench = false;
    this.dropperLevel = 0;     // 滴管内液量 0..1
    this.laserOn = false;
    this.laserTarget = null;   // colloid | nacl | cuso4 | water
    this.beamT = 0;            // 光束在当前目标上停留的时间
    this.seen = { colloid: false, nacl: false, cuso4: false, water: false };
    this.scatter = { colloid: 0, nacl: 0, cuso4: 0, water: 0 };
    this.phase = "empty";
  };

  Sim.prototype.setParam = function (k, v) { this.P[k] = v; };

  // 烧杯里的液体体积 / mL
  Sim.prototype.volume = function () { return this.water + this.drops * DROP_ML; };

  // 水是否真的在沸腾（没有水时温度再高也不叫沸腾）
  Sim.prototype.hot = function () { return this.T >= 99.5 && this.water > 0.5; };

  Sim.prototype.addWater = function (dv) {
    var room = WATER_TARGET - this.water;
    var a = AF.clamp(dv, 0, Math.max(0, room));
    this.water += a;
    return a;
  };

  Sim.prototype.addDrop = function () {
    if (this.drops >= 30) return false;
    this.drops++;
    if (!this.hot()) this.dripCold++;
    return true;
  };

  Sim.prototype.computePhase = function () {
    if (this.water <= 0.01) return "empty";
    if (this.floc > 0.5) return "floc";
    if (this.colloid >= 0.95) return this.lampOn ? "gelling" : "colloid";
    if (this.drops > 0) return "gelling";
    if (this.boil > 0.3) return "boil";
    if (this.lampOn) return "heating";
    if (this.T > T_ROOM + 6) return "cooling";
    return "ready";
  };

  Sim.prototype.tick = function (dt) {
    this.t += dt;
    var P = this.P;

    /* ---- 升温与冷却 */
    if (this.lampOn) {
      // 水越少升得越快；空烧杯只有空气可加热，几乎不升温
      var vol = this.volume();
      var k = vol > 0.5 ? Math.min(1.6, 40 / Math.max(8, vol)) : 0.30;
      this.T = Math.min(T_BOIL, this.T + 3.0 * P.heat * k * dt);
    } else {
      this.T = Math.max(T_ROOM, this.T - (this.T - T_ROOM) * 0.055 * dt);
    }
    var hot = this.hot();

    /* ---- 沸腾、沸腾前的小气泡、水汽、内壁水珠 */
    this.boil = AF.clamp(this.boil + (hot ? 0.9 : -1.6) * dt, 0, 1);
    this.preBoil = (this.water > 0.5 && this.T > 45 && !hot) ? AF.smooth(45, 90, this.T) : 0;
    var st = hot ? 0.30 + 0.70 * this.boil
      : (this.T > 70 ? 0.16 * (this.T - 70) / 30 : 0);
    this.steam = AF.damp(this.steam, st, 2.2, dt);
    this.wallDrops = AF.clamp(this.wallDrops + (this.boil > 0.25 ? 0.22 : -0.035) * dt, 0, 1);

    /* ---- FeCl₃ 水解成胶：只有沸腾时才明显进行 */
    var conc = P.fecl3Conc === "saturated" ? 1 : 0.22;
    var target = AF.clamp(this.drops / 5, 0, 1) * conc;
    // 逐滴加进沸水后先出浅黄（Fe³⁺ 未水解完），继续煮沸才慢慢转成红褐色；
    // 时间常数取 6 s 左右，正好对上"继续煮沸至液体呈红褐色"这一步
    var rate = hot ? 0.16 : 0.008;
    this.colloid += (target - this.colloid) * (1 - Math.exp(-rate * dt));

    /* ---- 聚沉：自来水 / 滴得太多 / 搅拌 / 久热 */
    var fRate = 0;
    if (P.waterKind === "tap" && this.drops > 0 && this.T > 60) fRate = 0.30;
    if (this.drops > 8) fRate = Math.max(fRate, 0.55);
    if (this.stir > 0.5) fRate = Math.max(fRate, 0.45);
    if (this.overheat > 12) fRate = Math.max(fRate, 0.25);
    if (fRate > 0) this.floc = Math.min(1, this.floc + fRate * dt);
    if (this.colloid >= 0.95 && hot) this.overheat += dt;

    /* ---- 丁达尔散射强度 */
    // 胶体：粒子浓度决定；聚沉后的悬浊液粒子更大，散射更强
    // 溶液与纯水：粒子太小，散射弱到看不见
    // 浓 CuSO₄ 溶液对绿光、蓝紫光有弱散射，对红光没有 —— 教材改用 NaCl 作对照的原因
    var s = this.scatter;
    s.colloid = AF.clamp(this.colloid + 0.55 * this.floc, 0, 1);
    s.nacl = 0;
    s.water = 0;
    s.cuso4 = P.laserColor === "red" ? 0 : 0.34;

    /* ---- 光束停在某只烧杯上足够久，就算"照过了" */
    if (this.laserOn && this.laserTarget) {
      this.beamT += dt;
      if (this.beamT >= 1.0) this.seen[this.laserTarget] = true;
    } else {
      this.beamT = 0;
    }

    this.phase = this.computePhase();
  };

  Sim.prototype.snapshot = function () {
    var o = { P: {}, seen: {} };
    for (var i = 0; i < SCALARS.length; i++) o[SCALARS[i]] = this[SCALARS[i]];
    for (var k in this.P) o.P[k] = this.P[k];
    for (var s in this.seen) o.seen[s] = this.seen[s];
    return o;
  };

  Sim.prototype.restore = function (o) {
    if (!o) return;
    for (var i = 0; i < SCALARS.length; i++) {
      var k = SCALARS[i];
      if (o[k] !== undefined) this[k] = o[k];
    }
    for (var p in o.P) this.P[p] = o.P[p];
    for (var s in o.seen) this.seen[s] = o.seen[s];
    this.scatter.colloid = AF.clamp(this.colloid + 0.55 * this.floc, 0, 1);
    this.scatter.cuso4 = this.P.laserColor === "red" ? 0 : 0.34;
  };

  Sim.DROP_ML = DROP_ML;
  Sim.WATER_TARGET = WATER_TARGET;
  Sim.DEFAULTS = DEFAULTS;
  AF.Sim = Sim;
})(window.AF);
