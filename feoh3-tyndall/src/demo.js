/* demo.js — 自动演示：旁白驱动镜头（说完才切）+ 逐件器材特写 */
window.AF = window.AF || {};
(function (AF) {
  "use strict";

  var D = { active: false, t: 0, idx: 0, shotT: 0, cap: null, bar: null };

  function cam(tx, ty, dist, az, pol) {
    return { tx: tx, ty: ty, dist: dist, az: az === undefined ? 0 : az, pol: pol || 1.30 };
  }

  // 镜头分三档：全景 / 中景 / 特写。
  // 学生要看的不是"这件器材长什么样"，而是"哪个现象变了"，
  // 所以全景和中景居多；只有小到不凑近就看不见的现象才给特写。
  //   c = 镜头对准的点，r = 取景半径（越大越远）
  //   全景 r 55–65 / 中景 r 21–40 / 特写 r 9–15
  var FRAME = {
    wide:   { c: [-2, 12, 4],     r: 65, pol: 1.30 },   // 全景：加热装置 + 四只烧杯
    heat:   { c: [-63, 14, 2],    r: 26, pol: 1.30 },   // 中景：铁架台 + 石棉网 + 酒精灯 + 小烧杯
    bottle: { c: [-45, 6, 15],    r: 24, pol: 1.26 },   // 中景：蒸馏水 + 饱和 FeCl₃
    bench:  { c: [-26, 3, 19],    r: 22, pol: 1.24 },   // 中景：胶头滴管 + 玻璃棒
    laser:  { c: [16, 3, 8],      r: 26, pol: 1.26 },   // 中景：激光笔 + 烧杯
    row:    { c: [16, 5, 0],      r: 40, pol: 1.30 },   // 中景：四只烧杯排成一排
    b1:     { c: [-1, 4, 0],      r: 24, pol: 1.30 },   // 中景：激光笔 + NaCl 溶液
    b2:     { c: [23, 4, 0],      r: 24, pol: 1.30 },   // 中景：激光笔 + CuSO₄ 溶液
    b3:     { c: [47, 4, 0],      r: 24, pol: 1.30 },   // 中景：激光笔 + 蒸馏水
    aim0:   { c: [-24, 4, 0],     r: 24, pol: 1.30 },   // 中景：激光笔对准胶体
    prep:   { c: [-61, 16.0, 0],  r: 12, pol: 1.36 },   // 特写：石棉网上的小烧杯 + 网下的火焰
    b0:     { c: [-20, 3, 0],     r: 10, pol: 1.32 }    // 特写：胶体里的光路
  };

  var OVER = cam(-11, 14, 150, 0, 1.30);

  // 已搭建好时：逐件介绍器材。中景为主，能看清这一件，也能看出它在整套装置里的位置。
  var INTRO = [
    { cam: OVER, frame: "wide",
      say: "今天做胶体的制备和丁达尔效应。先看整套装置。" },

    { cam: OVER, frame: "heat",
      say: "铁架台上是铁圈和石棉网，酒精灯在铁圈下面加热。" },

    { cam: OVER, frame: "heat",
      say: "一百毫升的小烧杯放在石棉网上。烧杯不能直接用火烤。" },

    { cam: OVER, frame: "heat",
      say: "酒精灯用外焰加热石棉网，石棉网再把热量均匀地传给烧杯。" },

    { cam: OVER, frame: "bottle",
      say: "这两瓶是蒸馏水和饱和氯化铁溶液。制备胶体必须用蒸馏水。" },

    { cam: OVER, frame: "bench",
      say: "胶头滴管用来吸取氯化铁溶液，逐滴加到沸水里。" },

    { cam: OVER, frame: "bench",
      say: "玻璃棒是反面教具：搅拌会让胶体聚沉，所以标准流程里不能用。" },

    { cam: OVER, frame: "row",
      say: "台面上还有三只对照烧杯：氯化钠溶液、硫酸铜溶液和蒸馏水。" },

    { cam: OVER, frame: "laser",
      say: "激光笔发出红色激光，用来观察丁达尔效应。" }
  ];

  // 从零搭建时：装到哪件就介绍哪件
  var ASM = [
    { cam: cam(-11, 14, 165, 0, 1.12),
      say: "装置从台面上的零件开始装。零件都平放在台面上，一件一件拖到位置，靠近就会自动吸附。" },

    { cam: OVER, say: "第一件，把石棉网平放到铁圈上。",
      act: { k: "place", id: "gauze", at: 2.6 } },

    { cam: OVER, say: "第二件，把酒精灯从铁圈下面推进去。",
      act: { k: "place", id: "lamp", at: 2.6 } },

    { cam: OVER, say: "第三件，把小烧杯放到石棉网上。",
      act: { k: "place", id: "prep", at: 2.6 } },

    { cam: OVER, say: "第四件，把蒸馏水试剂瓶摆到台面上。",
      act: { k: "place", id: "dw", at: 2.6 } },

    { cam: OVER, say: "第五件，把饱和氯化铁溶液摆到台面上。装置装完了。",
      act: { k: "place", id: "fecl3", at: 2.6 } }
  ];

  // until：这一镜必须等到现象真的出现才切走。
  // 旁白是按时间走的，化学不是 —— 不加这个，讲解会跑在现象前面，
  // 观众看到的是"嘴上说变红了，画面上什么都没变"。
  function sim() { return AF.app && AF.app.sim; }

  var PROCEDURE = [
    { cam: OVER, frame: "heat",
      say: "装置装好了，开始做。第一步，向烧杯里加入四十毫升蒸馏水。",
      act: { k: "pour", at: 3.0 },
      until: function () { return Math.abs(sim().water - 40) <= 0.5; } },

    { cam: OVER, frame: "heat",
      say: "水加好了。取下灯帽，点燃酒精灯。",
      act: { k: "lamp", v: true, at: 2.6 },
      until: function () { return sim().lampOn; } },

    { cam: OVER, frame: "prep",
      say: "水慢慢冒泡，注意气泡越往上越小。",
      until: function () { return sim().T > 66; } },

    { cam: OVER, frame: "prep",
      say: "水开了，气泡越往上越大，液面翻腾，杯口有白色水汽。",
      until: function () { return sim().boil >= 0.95; } },

    { cam: OVER, frame: "bench",
      say: "胶头滴管吸的是饱和氯化铁溶液。",
      act: { k: "fill", at: 2.4 } },

    { cam: OVER, frame: "prep",
      say: "向沸水里逐滴加入五到六滴，液体由无色慢慢变黄。",
      act: { k: "drop", v: 6, at: 2.4 },
      until: function () { return sim().drops >= 5; } },

    { cam: OVER, frame: "heat",
      say: "继续煮沸，颜色越来越深，变成红褐色，但始终澄清透明。",
      until: function () { return sim().colloid >= 0.95; } },

    { cam: OVER, frame: "heat",
      say: "红褐色一出现就熄灭酒精灯，盖上灯帽。",
      act: { k: "cap", at: 2.8 },
      until: function () { return !sim().lampOn && sim().capped; } },

    { cam: OVER, frame: "row",
      say: "把烧杯取下，和三杯对照液排成一排。",
      act: { k: "move", at: 2.6 },
      until: function () { return sim().beakerOnBench; } },

    { cam: OVER, frame: "aim0",
      say: "打开红色激光笔，从侧面水平照过去。",
      act: { k: "laser", v: "colloid", at: 2.4 } },

    { cam: OVER, frame: "b0",
      say: "胶体里出现一条光亮的通路，这就是丁达尔效应。",
      until: function () { return sim().seen.colloid; } },

    { cam: OVER, frame: "b1",
      say: "照氯化钠溶液，没有光路。",
      act: { k: "laser", v: "nacl", at: 2.2 },
      until: function () { return sim().seen.nacl; } },

    { cam: OVER, frame: "b2",
      say: "照硫酸铜溶液，同样没有光路。",
      act: { k: "laser", v: "cuso4", at: 2.2 },
      until: function () { return sim().seen.cuso4; } },

    { cam: OVER, frame: "b3",
      say: "照蒸馏水，还是没有光路。",
      act: { k: "laser", v: "water", at: 2.2 },
      until: function () { return sim().seen.water; } },

    { cam: OVER, frame: "wide",
      say: "只有胶体有光路，溶液和纯水都没有。",
      act: { k: "laser", v: "colloid", at: 1.2 } },

    { cam: OVER, frame: "wide",
      say: "这就是胶体的制备和丁达尔效应。",
      act: { k: "laser", v: null, at: 1.0 } }
  ];

  var LIST = [];

  function buildTimeline() {
    var needAsm = !!(AF.Assembly && !AF.Assembly.isComplete());
    LIST = (needAsm ? ASM : INTRO).concat(PROCEDURE);
    for (var i = 0; i < LIST.length; i++) {
      LIST[i].fired = false; LIST[i].fired2 = false; LIST[i].seen = false;
    }
  }

  function build() {
    var cap = document.createElement("div");
    cap.id = "demo-cap";
    document.body.appendChild(cap);
    D.cap = cap;

    var bar = document.createElement("div");
    bar.id = "demo-bar";
    bar.innerHTML = '<button id="demo-pause">暂停</button><button id="demo-stop">停止演示</button>';
    D.btn = bar.querySelector("#demo-pause");
    D.btn.addEventListener("click", function () { D.togglePause(); });
    document.body.appendChild(bar);
    D.bar = bar;
    document.getElementById("demo-stop").addEventListener("click", function () { D.stop(); });

    var prog = document.createElement("div");
    prog.id = "demo-prog";
    prog.innerHTML = "<i></i>";
    document.body.appendChild(prog);
    D.prog = prog.querySelector("i");
  }

  // 没有中文语音时可用的兜底时长
  function fallbackDur(s) { return Math.max(5, Math.min(11, s.length / 5.5 + 1.6)); }

  function enter(i, goal) {
    var s = LIST[i];
    D.shotT = 0;
    D.sayDone = false;
    D.minHold = 0;
    if (s.act) D.minHold = s.act.at + 2.4;
    if (s.act2) D.minHold = Math.max(D.minHold, s.act2.at + 2.4);

    // 讲到哪件器材 / 哪个现象，镜头就对准它，让它落在画面正中
    var g = s.frame && FRAME[s.frame];
    // dist = r * 3.1 是"整屏取景"的换算；相机还会按 AF.Layout.k 再拉远一次，
    // 演示时两栏收起、k 不为 1，所以这里先除掉，FRAME 里的 r 才是真实取景半径。
    // 用 kGoal 而不是 k：k 还在往 kGoal 收敛，直接除 k 会让镜头在收敛过程中一路推近。
    var k = AF.Layout && AF.Layout.kGoal > 0.01 ? AF.Layout.kGoal : 1;
    goal.az = s.cam.az;
    goal.pol = s.cam.pol;
    if (g) {
      goal.tx = g.c[0];
      goal.ty = g.c[1];
      goal.tz = g.c[2];
      goal.dist = g.r * 3.1 / k;
      if (g.pol !== undefined) goal.pol = g.pol;
      if (g.az !== undefined) goal.az = g.az;
    } else {
      goal.dist = s.cam.dist * 1.34 / k;
      goal.tx = s.cam.tx;
      goal.ty = s.cam.ty;
      goal.tz = s.cam.tz || 0;
    }

    if (D.cap) { D.cap.textContent = s.say; D.cap.classList.add("on"); }

    var voiced = !!(AF.Sound && AF.Sound.canSpeak && AF.Sound.canSpeak());
    D.voiced = voiced;
    D.fallback = fallbackDur(s.say);
    if (voiced) {
      AF.Sound.say(s.say, function () { D.sayDone = true; });
    } else {
      D.sayDone = false;   // 没有语音时才用计时
    }
  }

  function run(a) {
    if (!a || !AF.app || !AF.app.act) return;
    if (a.k === "place") {
      if (AF.Assembly) AF.Assembly.placeAnimated(a.id);
      return;
    }
    AF.app.act(a.k, a.v);
  }

  function nextShot(goal) {
    D.idx++;
    if (D.idx >= LIST.length) { D.stop(); return; }
    enter(D.idx, goal);
  }

  D.start = function (opt) {
    if (!D.cap) build();
    if (AF.Sound && !AF.Sound.ready && !(opt && opt.noSound)) AF.Sound.init();
    if (AF.Modes) AF.Modes.silent = true;
    document.body.classList.add("demo-on");
    // 演示时两栏都真正收起：画面占满，相机也重新按整屏取景。
    // 只用 CSS 把栏位压透明是不够的 —— 可用区域没变，镜头还是偏的。
    if (AF.Layout) {
      D.wasOpen = { left: AF.Layout.left, right: AF.Layout.right };
      AF.Layout.set("left", false);
      AF.Layout.set("right", false);
    }
    if (AF.app && AF.app.resetAll) AF.app.resetAll(true);   // 保留装配状态，避免闪一下
    if (AF.Assembly) AF.Assembly.setInitial(AF.Assembly.initial);
    buildTimeline();
    D.active = true;
    D.paused = false;
    D.t = 0;
    D.idx = 0;
    enter(0, AF.app.goal);
  };

  D.stop = function () {
    D.active = false;
    D.paused = false;
    document.body.classList.remove("demo-paused");
    document.body.classList.remove("demo-ready");
    var db = document.getElementById("btn-demo");
    if (db) db.textContent = "自动演示";
    if (D.btn) D.btn.textContent = "暂停";
    document.body.classList.remove("demo-on");
    if (AF.Layout && D.wasOpen) {
      AF.Layout.set("left", D.wasOpen.left);
      AF.Layout.set("right", D.wasOpen.right);
      D.wasOpen = null;
    }
    if (D.cap) D.cap.classList.remove("on");
    if (AF.app && AF.app.hand) AF.app.hand("off");
    if (AF.Sound && AF.Sound.stopSay) AF.Sound.stopSay();
    if (AF.Modes) AF.Modes.silent = false;
  };

  D.tick = function (dt, goal) {
    if (!D.active || D.paused) return;
    D.t += dt;
    D.shotT += dt;

    var s = LIST[D.idx];
    if (!s) { D.stop(); return; }

    // 动作还没做完就等它做完。动作入口在上一个动作没结束时是直接 return 的，
    // 演示如果不等，就会把动作静默丢掉 —— 表现就是"演示跑完了但什么现象都没有"。
    var busy = !!(AF.app && AF.app.busy && AF.app.busy());
    if (s.act && !s.fired && D.shotT >= s.act.at && !busy) { s.fired = true; run(s.act); }
    if (s.act2 && !s.fired2 && D.shotT >= s.act2.at && !busy) { s.fired2 = true; run(s.act2); }

    // 说完 → 再停一拍 → 动作做完 → 现象出现 → 切下一镜
    // 现象条件要"锁存"：有些现象是一闪而过的（沸腾的气泡在熄灯后就没了），
    // 等动作做完再回头查就已经不成立了。
    if (s.until && !s.seen && s.until()) s.seen = true;
    var seen = !s.until || s.seen;
    var ready = D.voiced ? D.sayDone : (D.shotT >= D.fallback);
    // D.hold：截图工具要停在"下一拍就切"的这一格上，演示本身用不到
    var cut = ready && D.shotT >= D.minHold && D.shotT >= 3.2 && !busy && seen;
    if (cut && !D.hold) { nextShot(goal); return; }
    // 只有语音彻底卡住、或现象迟迟不来才兜底，平时绝不打断
    if (D.shotT > (s.until ? 240 : 75) && !D.hold) { nextShot(goal); return; }

    if (D.prog) {
      var frac = (D.idx + Math.min(1, D.shotT / D.fallback)) / LIST.length;
      D.prog.style.width = Math.min(100, frac * 100).toFixed(1) + "%";
    }
  };

  D.togglePause = function () {
    if (!D.active) return;
    D.paused = !D.paused;
    document.body.classList.toggle("demo-paused", D.paused);
    if (D.btn) D.btn.textContent = D.paused ? "继续" : "暂停";
    if (AF.Sound) {
      if (D.paused && AF.Sound.pauseSay) AF.Sound.pauseSay();
      else if (!D.paused && AF.Sound.resumeSay) AF.Sound.resumeSay();
    }
  };

  D.isActive = function () { return D.active; };
  D.shotCount = function () { return LIST.length; };
  D.FRAME = FRAME;          // 给 tools/frames.mjs 逐个取景截图用

  // 给无头截图用：当前这一镜走到哪了、下一拍会不会切。
  // 切镜的判据必须和 tick() 里那一条完全一样，否则截到的是"刚切过来"而不是"说完话"。
  D.peek = function () {
    var s = LIST[D.idx];
    if (!s) return null;
    var busy = !!(AF.app && AF.app.busy && AF.app.busy());
    var seen = !s.until || s.seen;
    var ready = D.voiced ? D.sayDone : (D.shotT >= D.fallback);
    return {
      idx: D.idx, say: s.say, frame: s.frame || null, shotT: +D.shotT.toFixed(2),
      cut: !!(ready && D.shotT >= D.minHold && D.shotT >= 3.2 && !busy && seen)
    };
  };

  AF.Demo = D;
})(window.AF);
