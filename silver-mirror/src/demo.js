/* demo.js — 自动演示：旁白驱动镜头（说完才切）+ 逐件器材介绍 */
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
  var FRAME = {
    wide:   { c: [-2, 17, -6],    r: 33, pol: 1.26 },   // 整套装置
    row:    { c: [0, 19, -22],    r: 26, pol: 1.22 },   // 后排试剂瓶 / 滴瓶
    bath:   { c: [-20, 19, 0],    r: 24, pol: 1.28 },   // 水浴装置：烧杯 + 酒精灯 + 铁夹
    rack:   { c: [0, 10, 0],      r: 14, pol: 1.30 },   // 试管架 + 试管
    waste:  { c: [20, 7, 0],      r: 11, pol: 1.30 },   // 废液缸
    tube:   { c: [0, 2.9, 0],     r: 4.6, pol: 1.32 },  // 特写：试管底部的液体与沉淀
    bathT:  { c: [-20, 22, 0],    r: 10, pol: 1.32 },   // 特写：水浴里的试管
    mirror: { c: [-20, 20.5, 0],  r: 7,  pol: 1.34 }    // 特写：银镜
  };

  var OVER = cam(-2, 17, 105, 0, 1.26);

  // 已搭建好时：逐件介绍器材。中景为主，能看清这一件，也能看出它在整套装置里的位置。
  var INTRO = [
    { cam: OVER, frame: "wide",
      say: "今天做乙醛的银镜反应：让银长在试管内壁上，变成一面光亮的镜子。" },

    { cam: OVER, frame: "row",
      say: "后排是六个试剂瓶。棕色瓶里是硝酸银，见光会分解，必须避光保存。" },

    { cam: OVER, frame: "row",
      say: "稀氨水和乙醛各配一支胶头滴管，用多少滴多少。" },

    { cam: OVER, frame: "bath",
      say: "左边是水浴装置：铁圈上垫着石棉网，石棉网上放烧杯，下面是酒精灯。" },

    { cam: OVER, frame: "rack",
      say: "试管插在试管架上，银镜反应就在这支试管里进行。" },

    { cam: OVER, frame: "waste",
      say: "右边是废液缸：洗液和实验废液都倒在这里。" }
  ];

  // 从零搭建时：装到哪件就介绍哪件
  var ASM = [
    { cam: cam(-2, 14, 110, 0, 1.12),
      say: "装置从台面上的零件开始装。零件都平放在台面上，一件一件拖到位置，靠近就会自动吸附。" },

    { cam: OVER, say: "第一件，把烧杯放到石棉网上。",
      act: { k: "place", id: "beaker", at: 2.4 } },

    { cam: OVER, say: "第二件，酒精灯推进铁圈下面。",
      act: { k: "place", id: "lamp", at: 2.4 } },

    { cam: OVER, say: "第三件，把试管插进试管架。",
      act: { k: "place", id: "tube", at: 2.6 } },

    { cam: OVER, say: "第四件，硝酸银滴瓶的滴管插回瓶里。",
      act: { k: "place", id: "dropAg", at: 2.6 } },

    { cam: OVER, say: "第五件，稀氨水滴瓶的滴管。",
      act: { k: "place", id: "dropNH3", at: 2.6 } },

    { cam: OVER, say: "最后一件，乙醛滴瓶的滴管。装置到这里就装完了。",
      act: { k: "place", id: "dropCHO", at: 2.6 } }
  ];

  // until：这一镜必须等到现象真的出现才切走。
  // 旁白是按时间走的，化学不是 —— 不加这个，讲解会跑在现象前面。
  function sim() { return AF.app && AF.app.sim; }

  var PROCEDURE = [
    { cam: OVER, frame: "rack",
      say: "第一步，洗涤试管。先倒入少量稀氢氧化钠溶液。",
      act: { k: "wash", at: 2.2 } },

    { cam: OVER, frame: "rack",
      say: "振荡试管，让碱液把管壁上的油污洗掉。",
      act: { k: "shake", at: 2.2 } },

    { cam: OVER, frame: "waste",
      say: "把洗液倒进废液缸。",
      act: { k: "dump", at: 2.2 } },

    { cam: OVER, frame: "rack",
      say: "再倒入蒸馏水冲洗。",
      act: { k: "rinse", at: 2.2 } },

    { cam: OVER, frame: "waste",
      say: "把水倒干净，试管就洗好了。",
      act: { k: "dump", at: 2.2 },
      until: function () { return sim().clean >= 2; } },

    { cam: OVER, frame: "rack",
      say: "第二步，用胶头滴管滴入硝酸银溶液，大约二十滴。",
      act: { k: "agno3", at: 2.4 },
      until: function () { return sim().agAdded && sim().dropFill.ag < 0.03; } },

    { cam: OVER, frame: "tube",
      say: "第三步，逐滴加入稀氨水。先出现棕黑色沉淀，继续滴加，沉淀逐渐溶解。",
      act: { k: "nh3", v: "end", at: 2.4 },
      until: function () { return sim().precip <= 1e-12 && sim().nComplex > 0; } },

    { cam: OVER, frame: "tube",
      say: "沉淀恰好溶解，银氨溶液就配好了。再滴就过量了。" },

    { cam: OVER, frame: "rack",
      say: "第四步，加入三滴乙醛。",
      act: { k: "cho", at: 2.2 },
      until: function () { return sim().choAdded && sim().dropFill.cho < 0.03; } },

    { cam: OVER, frame: "rack",
      say: "振荡试管，让乙醛和银氨溶液混合均匀。",
      act: { k: "shake", at: 2.2 },
      until: function () { return sim().shook; } },

    { cam: OVER, frame: "bath",
      say: "第五步，水浴加热。先点燃酒精灯，把烧杯里的水烧热。",
      act: { k: "lamp", v: true, at: 2.4 } },

    { cam: OVER, frame: "bath",
      say: "水温升到热水（不沸腾），把试管夹进烧杯，底部悬在热水里。",
      act: { k: "bath", at: 2.6 },
      until: function () { return sim().inBath && sim().T >= 55; } },

    { cam: OVER, frame: "bathT",
      say: "银镜反应开始了：银一点点沉积在试管内壁。",
      until: function () { return sim().mirror > 0.25; } },

    { cam: OVER, frame: "mirror",
      say: "继续静置，不要振荡。试管内壁长出光亮的银镜。",
      until: function () { return sim().reactDone; } },

    { cam: OVER, frame: "bath",
      say: "第六步，结束实验。先把试管从水浴里取出来，再熄灭酒精灯。",
      act: { k: "unbath", at: 2.4 }, act2: { k: "lamp", v: false, at: 7.4 } },

    { cam: OVER, frame: "waste",
      say: "最后，往废液缸里倒稀盐酸，把残留的银氨溶液破坏掉。",
      act: { k: "hcl", at: 2.4 },
      until: function () { return sim().wasteTreated; } },

    { cam: OVER, frame: "wide",
      say: "这就是乙醛的银镜反应：银镜长在试管内壁，乙醛被氧化成醋酸铵。" }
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
    goal.az = s.cam.az;
    goal.pol = s.cam.pol;
    if (g) {
      goal.tx = g.c[0];
      goal.ty = g.c[1];
      goal.tz = g.c[2];
      goal.dist = g.r * 3.1;
      if (g.pol !== undefined) goal.pol = g.pol;
      if (g.az !== undefined) goal.az = g.az;
    } else {
      goal.dist = s.cam.dist * 1.34;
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
    // 演示如果不等，就会把动作静默丢掉。
    var busy = !!(AF.app && AF.app.busy && AF.app.busy());
    if (s.act && !s.fired && D.shotT >= s.act.at && !busy) { s.fired = true; run(s.act); }
    if (s.act2 && !s.fired2 && D.shotT >= s.act2.at && !busy) { s.fired2 = true; run(s.act2); }

    // 说完 → 再停一拍 → 动作做完 → 现象出现 → 切下一镜
    // 现象条件要"锁存"：有些现象是一闪而过的，等动作做完再回头查就已经不成立了。
    if (s.until && !s.seen && s.until()) s.seen = true;
    var seen = !s.until || s.seen;
    var ready = D.voiced ? D.sayDone : (D.shotT >= D.fallback);
    if (ready && D.shotT >= D.minHold && D.shotT >= 3.2 && !busy && seen) {
      nextShot(goal);
      return;
    }
    // 只有语音彻底卡住、或现象迟迟不来才兜底，平时绝不打断
    if (D.shotT > (s.until ? 240 : 75)) { nextShot(goal); return; }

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
  D.FRAME = FRAME;      // 自验用：每个取景的镜头参数

  AF.Demo = D;
})(window.AF);
