/* demo.js — 自动演示：旁白驱动镜头（说完才切）+ 逐件器材特写 */
window.AF = window.AF || {};
(function (AF) {
  "use strict";

  var D = { active: false, t: 0, idx: 0, shotT: 0, cap: null, bar: null };

  function cam(tx, ty, dist, az, pol) {
    return { tx: tx, ty: ty, dist: dist, az: az === undefined ? 0 : az, pol: pol || 1.30 };
  }

  // 镜头分三档：全景 / 中景 / 特写。
  // 学生要看的不是"这件器材长什么样"，而是"气走到哪了、哪个现象变了"，
  // 所以全景和中景居多；只有小到不凑近就看不见的现象才给特写。
  //   c = 镜头对准的点，r = 取景半径（越大越远）
  var FRAME = {
    wide:    { c: [2, 22, 0], r: 60, pol: 1.30 },      // 整套装置，看气路走向
    gen:     { c: [-44, 28.5, 0], r: 38, pol: 1.28 },  // 发生装置：铁架台 + 烧瓶 + 分液漏斗 + 酒精灯
    flask:   { c: [-47.5, 22, 0], r: 22, pol: 1.30 },
    sep:     { c: [-47.5, 41, 0], r: 21, pol: 1.30 },
    lamp:    { c: [-47.5, 7, 0], r: 14, pol: 1.32 },
    stopper: { c: [-47.5, 31, 0], r: 13, pol: 1.30 },
    path1:   { c: [-36, 17, 0], r: 30, pol: 1.30 },    // 烧瓶 → 橡胶管 → 洗气瓶①
    wash1:   { c: [-28.5, 9, 0], r: 21, pol: 1.30 },
    wash2:   { c: [-9.5, 9, 0], r: 21, pol: 1.30 },
    wash:    { c: [-19, 10, 0], r: 27, pol: 1.30 },    // 洗气瓶① + ②
    collect: { c: [9.5, 9, 0], r: 22, pol: 1.30 },
    vent:    { c: [10.4, 11, 3], r: 13, pol: 1.32 },   // 集气瓶出口 + 试纸
    paper:   { c: [10.6, 12.2, 4.5], r: 9, pol: 1.34 }, // 试纸变色特写
    prop:    { c: [28.5, 9, 0], r: 21, pol: 1.30 },
    strips:  { c: [28.5, 6.6, 0], r: 11, pol: 1.32 },   // 四条试纸 / 布条特写
    tail:    { c: [47.5, 8, 0], r: 18, pol: 1.30 },
    column:  { c: [47.5, 8.8, 0], r: 14, pol: 1.30 },   // 漏斗颈里的液柱
    // 后排：金属燃烧 / 氢气 / 氯离子检验（阶梯台上，z = -22）
    na:      { c: [-42.5, 19, -22], r: 14, pol: 1.24, az: 0.5 }, // 斜着看：正前方被铁架台和烧瓶挡住
    cu:      { c: [-25.5, 19, -22], r: 14, pol: 1.24 },
    fe:      { c: [-8.5, 19, -22], r: 14, pol: 1.24 },
    h2:      { c: [8.5, 20, -22], r: 15, pol: 1.24 },
    src:     { c: [25.5, 17, -22], r: 13, pol: 1.24 },
    ag:      { c: [42.5, 17, -22], r: 13, pol: 1.24 },
    row2:    { c: [0, 20, -22], r: 62, pol: 1.20 }
  };

  var OVER = cam(8, 23, 140, 0, 1.30);

  // 已搭建好时：逐件介绍器材。中景为主，能看清这一件，也能看出它在整套装置里的位置。
  var INTRO = [
    { cam: OVER, frame: "wide",
      say: "氯气是黄绿色、有刺激性气味的气体。这个实验要把它制出来，再验证它的性质。" },

    { cam: OVER, frame: "gen",
      say: "先是铁架台。铁圈上垫着石棉网，酒精灯在下面加热，铁夹夹住瓶颈。" },

    { cam: OVER, frame: "flask",
      say: "圆底烧瓶放在石棉网上。里面要装二氧化锰和浓盐酸。" },

    { cam: OVER, frame: "sep",
      say: "分液漏斗里盛浓盐酸，靠活塞控制加酸的速率。" },

    { cam: OVER, frame: "lamp",
      say: "酒精灯提供反应所需的温度。二氧化锰和浓盐酸要共热才反应。" },

    { cam: OVER, frame: "stopper",
      say: "双孔橡胶塞封住瓶口。一个孔插分液漏斗，另一个孔插导气管。" },

    { cam: OVER, frame: "wash1",
      say: "洗气瓶一装饱和食盐水，除去氯气里混有的氯化氢。" },

    { cam: OVER, frame: "wash2",
      say: "洗气瓶二装浓硫酸，把氯气干燥。" },

    { cam: OVER, frame: "collect",
      say: "集气瓶用向上排空气法收集氯气，瓶后衬一张白纸，方便看清黄绿色。" },

    { cam: OVER, frame: "prop",
      say: "性质验证瓶里悬着干燥和湿润的布条，还有湿润的淀粉碘化钾试纸和蓝色石蕊试纸。" },

    { cam: OVER, frame: "tail",
      say: "最后是尾气吸收。烧杯里是氢氧化钠溶液，倒扣漏斗把氯气导进去。" },

    { cam: OVER, frame: "row2",
      say: "后排是性质验证区。三个瓶子里是预先收集满的氯气，分别用来做钠、铜、铁丝的燃烧。" },

    { cam: OVER, frame: "src",
      say: "这一侧是氢气发生装置，旁边是检验氯离子用的试管。" }
  ];

  // 从零搭建时：装到哪件就介绍哪件
  var ASM = [
    { cam: cam(-5, 20, 152, 0, 1.12),
      say: "装置从台面上的零件开始装。零件都平放在台面上，一件一件拖到位置，靠近就会自动吸附。" },

    { cam: OVER, say: "第一件，把圆底烧瓶放到石棉网上，铁夹夹住瓶颈。",
      act: { k: "place", id: "flask", at: 2.6 } },

    { cam: OVER, say: "第二件，双孔橡胶塞塞进瓶口。",
      act: { k: "place", id: "stopper", at: 2.4 } },

    { cam: OVER, say: "第三件，分液漏斗插进塞子的一个孔。",
      act: { k: "place", id: "sep", at: 2.6 } },

    { cam: OVER, say: "第四件，导气管插进另一个孔。",
      act: { k: "place", id: "delivery", at: 2.6 } },

    { cam: OVER, say: "第五件，酒精灯从铁圈下面推进去。",
      act: { k: "place", id: "lamp", at: 2.6 } },

    { cam: OVER, say: "第六件，洗气瓶一，装饱和食盐水。",
      act: { k: "place", id: "wash1", at: 2.6 } },

    { cam: OVER, say: "第七件，洗气瓶二，装浓硫酸。",
      act: { k: "place", id: "wash2", at: 2.6 } },

    { cam: OVER, say: "第八件，集气瓶。",
      act: { k: "place", id: "collect", at: 2.6 } },

    { cam: OVER, say: "第九件，性质验证瓶。",
      act: { k: "place", id: "prop", at: 2.6 } },

    { cam: OVER, say: "第十件，尾气吸收的烧杯。",
      act: { k: "place", id: "beaker", at: 2.6 } },

    { cam: OVER, say: "最后一件，倒扣漏斗架在烧杯上。橡胶管会自动连好，装置到这里就装完了。",
      act: { k: "place", id: "funnel", at: 2.6 } }
  ];

  // until：这一镜必须等到现象真的出现才切走。
  // 旁白是按时间走的，化学不是 —— 不加这个，讲解会跑在现象前面，
  // 观众看到的是"嘴上说变蓝了，画面上什么都没变"。
  function sim() { return AF.app && AF.app.sim; }

  var PROCEDURE = [
    { cam: OVER, frame: "wide",
      say: "装置装好了，开始做。第一步，检查气密性。关闭分液漏斗活塞，微热烧瓶。",
      act: { k: "leak", at: 3.0 } },

    { cam: OVER, frame: "tail",
      say: "瓶内气体受热膨胀，从倒扣漏斗的边缘冒出一串气泡。",
      until: function () { return sim().leakBubbles > 0.7; } },

    { cam: OVER, frame: "column",
      say: "停止加热，气体收缩，氢氧化钠溶液升进漏斗颈，形成一段液柱。这说明装置不漏气。",
      act: { k: "leakEnd", at: 3.0 },
      until: function () { return sim().leakChecked; } },

    { cam: OVER, frame: "gen",
      say: "第二步，用药匙把二氧化锰粉末加进圆底烧瓶。",
      act: { k: "mno2", at: 2.6 } },

    { cam: OVER, frame: "gen",
      say: "第三步，把浓盐酸倒进分液漏斗，再打开活塞，让浓盐酸逐滴落到二氧化锰上。",
      act: { k: "hcl", at: 2.6 }, act2: { k: "cock", v: true, at: 6.4 } },

    { cam: OVER, frame: "gen",
      say: "第四步，点燃酒精灯。二氧化锰和浓盐酸共热，开始产生氯气。",
      act: { k: "lamp", v: true, at: 2.8 },
      until: function () { return sim().rate > 1e-6; } },

    { cam: OVER, frame: "path1",
      say: "氯气先通过饱和食盐水，除掉混在里面的氯化氢。",
      until: function () { return sim().bubWash1 > 0.45; } },

    { cam: OVER, frame: "wash",
      say: "再通过浓硫酸干燥。除杂必须在干燥之前，否则氯气又会被水汽打湿。",
      until: function () { return sim().bubWash2 > 0.45; } },

    { cam: OVER, frame: "collect",
      say: "干燥的氯气进入集气瓶。氯气比空气重，从瓶底往上把空气从短导管排出去。",
      until: function () { return sim().collectFill > 0.55; } },

    { cam: OVER, frame: "vent",
      say: "瓶内充满以后，把湿润的淀粉碘化钾试纸放到短导管出口。",
      act: { k: "test", at: 3.0 },
      until: function () { return sim().collectFill > 0.97; } },

    { cam: OVER, frame: "paper",
      say: "试纸变蓝，说明氯气已经收集满。",
      until: function () { return sim().fullTest > 0.8; } },

    { cam: OVER, frame: "prop",
      say: "接着氯气进入性质验证瓶。干燥的布条不褪色，湿润的布条褪色。",
      until: function () { return sim().wetBleach > 0.85; } },

    { cam: OVER, frame: "strips",
      say: "湿润的淀粉碘化钾试纸变蓝，湿润的蓝色石蕊试纸先变红，然后褪色。",
      until: function () { return sim().kiBlue > 0.9 && sim().litmusBleach > 0.75; } },

    { cam: OVER, frame: "tail",
      say: "多余的氯气被氢氧化钠溶液吸收，不会排到空气里。",
      until: function () { return sim().bubTail > 0.25; } },

    { cam: OVER, frame: "na",
      say: "接着做金属燃烧。钠在氯气中剧烈燃烧，发出黄色火焰，产生大量白烟。",
      act: { k: "na", at: 2.6 },
      until: function () { return sim().r2.na.done; } },

    { cam: OVER, frame: "cu",
      say: "铜丝在氯气中燃烧，产生棕黄色的烟；加少量水后，溶液呈蓝绿色。",
      act: { k: "cu", at: 2.6 },
      until: function () { return sim().r2.cu.done; } },

    { cam: OVER, frame: "fe",
      say: "铁丝在氯气中燃烧，产生棕褐色的烟。氯气把铁氧化到最高价，产物是氯化铁。",
      act: { k: "fe", at: 2.6 },
      until: function () { return sim().r2.fe.done; } },

    { cam: OVER, frame: "h2",
      say: "再看氢气。先通入氢气把瓶里的空气排尽——空气没排尽就点燃会爆炸。",
      act: { k: "h2", at: 2.6 },
      until: function () { return sim().r2.h2.stage >= 1 && sim().r2.h2.purge >= 1; } },

    { cam: OVER, frame: "h2",
      say: "空气排尽后点燃。氢气在氯气中安静燃烧，发出苍白色火焰，瓶口出现白雾。",
      act: { k: "h2", at: 2.6 },
      until: function () { return sim().r2.h2.done; } },

    { cam: OVER, frame: "ag",
      say: "最后检验氯离子。向氯化钠溶液里滴入硝酸银，立即出现白色凝乳状沉淀。",
      act: { k: "ag", at: 2.6 },
      until: function () { return sim().r2.ag.done; } },

    { cam: OVER, frame: "wide",
      say: "最后结束实验。先熄灭酒精灯，等装置冷却，再关闭分液漏斗活塞。",
      act: { k: "lamp", v: false, at: 3.0 }, act2: { k: "cock", v: false, at: 8.0 } },

    { cam: OVER, frame: "wide",
      say: "这就是氯气的实验室制备和性质验证。" }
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
    if (AF.app) AF.app.leakHold = true;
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
    if (AF.app) AF.app.leakHold = false;
    if (AF.app && AF.app.cancelLeak) AF.app.cancelLeak();
  };

  D.tick = function (dt, goal) {
    if (!D.active || D.paused) return;
    D.t += dt;
    D.shotT += dt;

    var s = LIST[D.idx];
    if (!s) { D.stop(); return; }

    // 动作还没做完就等它做完。动作入口（startPour / doLeak / doCock…）在上一个
    // 动作没结束时是直接 return 的，演示如果不等，就会把动作静默丢掉 ——
    // 表现就是"演示跑完了但什么现象都没有"。
    var busy = !!(AF.app && AF.app.busy && AF.app.busy());
    var leaking = !!(AF.app && AF.app.leaking && AF.app.leaking());
    // 检漏期间不能加药品 —— 加药入口会直接 return
    var blocked = busy || (leaking && (s.act && (s.act.k === "mno2" || s.act.k === "hcl")));
    if (s.act && !s.fired && D.shotT >= s.act.at && !blocked) { s.fired = true; run(s.act); }
    if (s.act2 && !s.fired2 && D.shotT >= s.act2.at && !blocked) { s.fired2 = true; run(s.act2); }

    // 说完 → 再停一拍 → 动作做完 → 现象出现 → 切下一镜
    // 现象条件要"锁存"：有些现象是一闪而过的（检漏的气泡在熄灯后就没了），
    // 等动作做完再回头查就已经不成立了。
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

  AF.Demo = D;
})(window.AF);
