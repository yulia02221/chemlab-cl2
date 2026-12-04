/* modes.js — 标准模式 / 探索模式 + 操作日志 + 核验与复盘 */
window.AF = window.AF || {};
(function (AF) {
  "use strict";

  var M = {};
  var st = null;
  var dom = {};

  /* ------------------------------------------------------------ 步骤定义 */
  var STEPS = [
    {
      id: "leak",
      title: "检查装置气密性",
      desc: "关闭分液漏斗活塞，微热圆底烧瓶。瓶内气体受热膨胀，从尾气漏斗边缘冒出气泡；停止加热后导管内形成一段液柱，说明装置不漏气。",
      done: function (s) { return s.leakChecked; },
      hints: [
        "这一步还缺一个动作。",
        "整套装置必须先证明不漏气，才能装药品。",
        "关闭分液漏斗活塞后微热烧瓶：瓶内气体受热膨胀，如果装置密闭，多余的气体只能从最后的倒扣漏斗边缘冒出来；停止加热后气体收缩，NaOH 溶液会被压进漏斗颈形成液柱。",
        "按底部的「检查气密性」，或先点燃酒精灯微热、再熄灭它。"
      ]
    },
    {
      id: "mno2",
      title: "加入二氧化锰",
      desc: "用药匙把黑色二氧化锰粉末加进圆底烧瓶。",
      done: function (s) { return s.mno2Added; },
      hints: [
        "这一步还缺一个动作。",
        "烧瓶里还只有空气。",
        "反应物有两个：二氧化锰（氧化剂）和浓盐酸。先把二氧化锰粉末加进烧瓶。",
        "点击台面上的二氧化锰试剂瓶，或按底部的「加二氧化锰」。"
      ]
    },
    {
      id: "hcl",
      title: "加入浓盐酸并打开活塞",
      desc: "把浓盐酸倒进分液漏斗，再打开活塞，让浓盐酸逐滴落到二氧化锰上。",
      done: function (s) { return s.hclAdded && s.cockOpen; },
      hints: [
        "这一步还缺一个动作。",
        "分液漏斗是空的，或者活塞还关着。",
        "浓盐酸必须先倒进分液漏斗，再打开活塞滴加——这样才能控制反应速率。常温下反应很慢，所以此时还不会大量产气。",
        "点击浓盐酸试剂瓶倒入，再点击分液漏斗的活塞（或按底部按钮）打开它。"
      ]
    },
    {
      id: "heat",
      title: "点燃酒精灯加热",
      desc: "点燃酒精灯，用外焰加热石棉网。二氧化锰与浓盐酸共热开始产生氯气。",
      done: function (s) { return s.lampOn && s.rate > 0; },
      hints: [
        "这一步还缺一个动作。",
        "浓盐酸已经滴下去了，但反应几乎不发生。",
        "MnO₂ + 4HCl(浓) 需要加热。常温下反应极慢，加热到 60 ℃ 以上才有明显的氯气产生。",
        "点击酒精灯，或按底部的「点燃酒精灯」。"
      ]
    },
    {
      id: "wash",
      title: "除杂与干燥",
      desc: "氯气先通过饱和食盐水除去氯化氢，再通过浓硫酸干燥。观察两个洗气瓶里的气泡。",
      done: function (s) { return s.flow > 0 && s.washPass > 1e-5; },
      hints: [
        "继续观察，气路还没有走通。",
        "看洗气瓶①的长导管末端，应该有气泡连续冒出。",
        "生成的氯气中混有 HCl 和水蒸气。先用饱和食盐水除 HCl（HCl 极易溶于水，而 Cl₂ 在饱和食盐水中溶解度很小），再用浓硫酸干燥。",
        "等两个洗气瓶里都有连续气泡，说明气路已经连通。"
      ]
    },
    {
      id: "collect",
      title: "收集并验满",
      desc: "氯气用向上排空气法收集在集气瓶里。把湿润的淀粉-KI 试纸放在短导管出口，试纸变蓝说明已满。",
      done: function (s) { return s.collectFill >= 0.98 && s.fullTest > 0.5; },
      hints: [
        "集气瓶里还没有充满氯气。",
        "看集气瓶后面的白纸：黄绿色气体应该从瓶底一直升到瓶塞。",
        "氯气密度约为空气的 2.5 倍，所以用向上排空气法：长导管进、短导管出。瓶内充满后氯气才从短管逸出，此时出口处的湿润淀粉-KI 试纸会变蓝。",
        "等集气瓶充满后，点击表面皿上的淀粉-KI 试纸把它移到出口处。"
      ]
    },
    {
      id: "verify",
      title: "验证氯气的性质",
      desc: "观察性质验证瓶：干燥布条不褪色，湿润布条褪色；湿润淀粉-KI 试纸变蓝，湿润蓝色石蕊试纸先变红后褪色。",
      done: function (s) { return s.wetBleach > 0.9 && s.dryBleach < 0.05 && s.kiBlue > 0.8; },
      hints: [
        "继续观察，性质验证瓶里的现象还没出来。",
        "氯气要先把集气瓶充满，才会进入后面的性质验证瓶。",
        "干燥氯气没有漂白性，干燥布条不褪色；氯气溶于水生成 HCl 和 HClO，HClO 有强漂白性，所以湿润布条褪色。Cl₂ + 2KI → 2KCl + I₂，碘遇淀粉变蓝。",
        "等性质验证瓶里充满氯气，四条试纸和布条的现象都会出现。"
      ]
    },
    {
      id: "shut",
      title: "结束实验",
      desc: "先熄灭酒精灯，再关闭分液漏斗活塞。顺序不能颠倒。",
      done: function (s) { return s.reacted && !s.lampOn && !s.cockOpen; },
      hints: [
        "实验还没有结束。",
        "先熄灭酒精灯，再关活塞。",
        "结束时的顺序是：先熄灭酒精灯，让装置冷却，再关闭分液漏斗活塞。如果先关活塞，瓶内气体冷却收缩，液体会沿导管倒吸。",
        "先按「熄灭酒精灯」，再按「关闭活塞」。"
      ]
    }
  ];

  var QUIZ = {
    q: "实验室制取的氯气中混有 HCl 和水蒸气，洗气瓶的连接顺序是：",
    options: [
      { k: "A", text: "先通过浓硫酸干燥，再通过饱和食盐水除 HCl", ok: false },
      { k: "B", text: "先通过饱和食盐水除 HCl，再通过浓硫酸干燥", ok: true },
      { k: "C", text: "两个洗气瓶的顺序可以任意调换", ok: false }
    ]
  };

  var ERR = {
    NO_LEAKCHECK: {
      title: "没有检查气密性",
      step: 1,
      varName: "装置气密性",
      effect: "无法保证不漏气",
      cause: "装药品之前必须先检查气密性。如果装置漏气，生成的氯气会从接口处逸出，既污染空气又收集不到纯净的氯气。",
      hint: "先检查气密性，再装药品。按底部的「检查气密性」。"
    },
    NO_MNO2: {
      title: "缺少二氧化锰",
      step: 2,
      varName: "反应物",
      effect: "不产生氯气",
      cause: "MnO₂ + 4HCl(浓) —Δ→ MnCl₂ + Cl₂↑ + 2H₂O。二氧化锰是氧化剂，没有它浓盐酸不会分解出氯气。",
      hint: "烧瓶里还没有二氧化锰，先把它加进去。"
    },
    NO_HCL: {
      title: "缺少浓盐酸",
      step: 3,
      varName: "反应物",
      effect: "不产生氯气",
      cause: "浓盐酸是反应物之一，而且必须是浓盐酸——稀盐酸与二氧化锰不反应。",
      hint: "分液漏斗里还没有浓盐酸，先把它倒进去。"
    },
    REPEAT_ADD: {
      title: "重复加料",
      step: 3,
      varName: "药品用量",
      effect: "反应失控",
      cause: "药品已经加过，再加一次会让反应物过量，产气速率失控。",
      hint: "这一步的药品已经加过了。"
    },
    ORDER_SHUTDOWN: {
      title: "结束顺序错误",
      step: 8,
      varName: "压强",
      effect: "倒吸",
      cause: "结束实验时必须先熄灭酒精灯、再关闭分液漏斗活塞。如果先关活塞，瓶内气体冷却收缩，压强下降，NaOH 溶液会沿导管倒吸进前面的装置。",
      hint: "不能先关活塞。先熄灭酒精灯，等装置冷却后再关活塞。"
    },
    TEST_EARLY: {
      title: "验满过早",
      step: 6,
      varName: "集气瓶充满度",
      effect: "试纸不变蓝",
      cause: "只有当集气瓶内氯气充满、开始从短导管逸出时，出口处的湿润淀粉-KI 试纸才会变蓝。",
      hint: "集气瓶里还没有充满氯气，试纸不会变蓝。"
    },
    NO_GAS: {
      title: "集气瓶里还没有氯气",
      step: 6,
      varName: "气体",
      effect: "无法验满",
      cause: "氯气还没有产生或还没有到达集气瓶。",
      hint: "集气瓶里还没有氯气，先把前面几步做完。"
    },
    EARLY_LAMP: {
      title: "加热过早",
      step: 4,
      varName: "温度",
      effect: "没有反应物",
      cause: "烧瓶里还没有反应物，加热也不会产生氯气。",
      hint: "烧瓶里还没有反应物，先加入二氧化锰和浓盐酸。"
    }
  };

  /* ------------------------------------------------------------ 工具 */
  function $(id) { return document.getElementById(id); }
  function fmt(t) {
    var s = Math.max(0, t);
    var m = Math.floor(s / 60);
    var ss = (s % 60).toFixed(1);
    return (m > 0 ? m + ":" + (ss < 10 ? "0" : "") : "") + ss + "s";
  }

  /* ------------------------------------------------------------ 初始化 */
  M.init = function () {
    st = {
      mode: "standard",
      step: 0,
      hint: 0,
      hintsUsed: 0,
      errors: 0,
      answered: false,
      log: [],
      seq: 0,
      t0: performance.now(),
      review: null,
      finished: false
    };

    buildBar();
    buildCard();
    buildReview();
    setMode("standard");
  };

  function buildBar() {
    var bar = document.createElement("div");
    bar.id = "modebar";
    bar.innerHTML =
      '<button data-mode="standard" class="on">标准模式</button>' +
      '<button data-mode="explore">探索模式</button>';
    document.body.appendChild(bar);
    dom.bar = bar;
    bar.addEventListener("click", function (e) {
      var b = e.target.closest("button");
      if (!b) return;
      setMode(b.getAttribute("data-mode"));
    });
  }

  function buildCard() {
    var card = document.createElement("section");
    card.id = "modecard";
    document.body.appendChild(card);
    dom.card = card;
  }

  function buildReview() {
    var r = document.createElement("div");
    r.id = "review";
    r.innerHTML =
      '<div class="rv-head"><h3>核验结果</h3>' +
      '<label class="rv-hide"><input type="checkbox" id="rv-hidecause"> 隐藏原因（教师模式）</label>' +
      '<button class="rv-close" id="rv-close" aria-label="关闭">×</button></div>' +
      '<div class="rv-body" id="rv-body"></div>' +
      '<div class="rv-foot"><button class="btn btn-ghost" id="rv-again">再来一次</button></div>';
    document.body.appendChild(r);
    dom.review = r;
    $("rv-close").addEventListener("click", function () { r.classList.remove("on"); });
    $("rv-again").addEventListener("click", function () {
      r.classList.remove("on");
      if (M.onRestart) M.onRestart();
    });
    $("rv-hidecause").addEventListener("change", function () { if (st.review) paintReview(); });
  }

  /* ------------------------------------------------------------ 模式切换 */
  function setMode(mode) {
    st.mode = mode;
    st.step = 0;
    st.hint = 0;
    st.hintsUsed = 0;
    st.errors = 0;
    st.answered = false;
    st.log = [];
    st.seq = 0;
    st.finished = false;
    st.review = null;
    st.t0 = performance.now();
    dom.review.classList.remove("on");
    Array.prototype.forEach.call(dom.bar.children, function (b) {
      b.classList.toggle("on", b.getAttribute("data-mode") === mode);
    });
    document.body.classList.toggle("mode-explore", mode === "explore");
    applyAssemblyStep();
    renderCard();
    if (M.onSwitch) M.onSwitch(mode);
  }
  M.setMode = setMode;
  M.getMode = function () { return st.mode; };

  /* ------------------------------------------------------------ 步骤推进 */

  // 需要从零搭建时，临时插在最前面的一步
  var STEP_ASSEMBLE = {
    id: "assemble",
    title: "组装装置",
    desc: "把圆底烧瓶放到石棉网上，垫上双孔橡胶塞，插上分液漏斗和导气管，再依次摆好酒精灯、两个洗气瓶、集气瓶、性质验证瓶，最后把烧杯和倒扣漏斗放在尾气端。",
    done: function () { return !AF.Assembly || AF.Assembly.isComplete(); },
    hints: [
      "装置还没装完。",
      "瓶口还空着，塞子、分液漏斗和导气管都还放在台面上。",
      "先把双孔橡胶塞塞进瓶口，再把分液漏斗和导气管插进塞子的两个孔——塞子是它们的基础；烧杯装好后才能放倒扣漏斗。",
      "把台面上的零件拖到目标位置，靠近会自动吸附。"
    ]
  };

  function applyAssemblyStep() {
    var need = !!(AF.Assembly && !AF.Assembly.isComplete());
    var i = STEPS.indexOf(STEP_ASSEMBLE);
    if (need && i < 0) STEPS.unshift(STEP_ASSEMBLE);
    if (!need && i >= 0) STEPS.splice(i, 1);
  }
  function currentStep() { return STEPS[st.step] || null; }

  function advance() {
    while (st.step < STEPS.length && !STEPS[st.step].manual && STEPS[st.step].done(AF.app.sim)) {
      st.step++;
      st.hint = 0;
    }
    if (st.step >= STEPS.length) finish();
  }

  function finish() {
    if (st.finished) return;
    st.finished = true;
    if (st.mode === "standard") {
      st.review = evaluate();
      showReview();
    }
  }

  /* ------------------------------------------------------------ 动作守卫 */
  // 返回 true 表示放行；false 表示标准模式下被拦下
  M.guard = function (action) {
    var sim = AF.app.sim;
    st.seq++;
    M.lastAction = action;
    if (M.silent) return true;
    if (st.mode === "standard") advance();

    // 还没装好装置时，任何操作都先提示去装装置
    if (st.mode === "standard") {
      var cs = currentStep();
      if (cs && cs.id === "assemble") {
        flashHint(STEP_ASSEMBLE.hints[st.hint > 0 ? st.hint : 0], true);
        renderCard();
        return false;
      }
    }

    if (st.mode === "explore") {
      record(action, true);
      return true;
    }

    var step = STEPS[st.step];
    if (!step) return true;
    var bad = null;

    if (action === "leak" && sim.leakChecked) bad = "REPEAT_ADD";
    else if (action === "mno2") {
      if (sim.mno2Added) bad = "REPEAT_ADD";
      else if (!sim.leakChecked) bad = "NO_LEAKCHECK";
    } else if (action === "hcl") {
      if (sim.hclAdded) bad = "REPEAT_ADD";
      else if (!sim.leakChecked) bad = "NO_LEAKCHECK";
      else if (!sim.mno2Added) bad = "NO_MNO2";
    } else if (action === "cock") {
      if (!sim.cockOpen) {                       // 准备打开
        if (!sim.hclAdded) bad = "NO_HCL";
      } else if (sim.lampOn && sim.reacted) {     // 准备关闭
        bad = "ORDER_SHUTDOWN";
      }
    } else if (action === "lamp") {
      if (!sim.lampOn) {
        // 瓶里没有任何药品时点燃 = 微热检漏，放行；否则必须有反应物
        if (sim.mno2Added || sim.hclAdded) {
          if (!sim.mno2Added) bad = "NO_MNO2";
          else if (!sim.hclAdded) bad = "NO_HCL";
        }
      }
    } else if (action === "test") {
      if (sim.collectFill < 0.02) bad = "NO_GAS";
    }

    if (bad) { fail(bad); return false; }
    record(action, true);
    return true;
  };

  function fail(code) {
    var e = ERR[code];
    st.errors++;
    st.log.push({
      seq: st.seq, t: (performance.now() - st.t0) / 1000,
      action: M.lastAction || "x", ok: false, code: code, title: e.title
    });
    renderCard();
    flashHint(e.hint, true);
  }

  function record(action, ok) {
    st.log.push({
      seq: st.seq, t: (performance.now() - st.t0) / 1000,
      action: action, ok: !!ok
    });
  }

  M.record = record;
  M.lastAction = "";

  // 环境事件（例如验满过早）：不进守卫，只记账
  M.event = function (code) {
    var e = ERR[code];
    if (!e) return;
    st.errors++;
    st.log.push({
      seq: ++st.seq, t: (performance.now() - st.t0) / 1000,
      action: "test", ok: false, code: code, title: e.title
    });
    if (st.mode === "standard") flashHint(e.hint, true);
  };

  /* ------------------------------------------------------------ 提示 */
  M.useHint = function () {
    var step = currentStep();
    if (!step) return;
    st.hint = Math.min(3, st.hint + 1);
    st.hintsUsed++;
    renderCard();
  };

  var flashTimer = 0;
  function flashHint(text, bad) {
    var box = $("mhint");
    if (!box) return;
    box.textContent = text;
    box.className = "mhint on" + (bad ? " bad" : "");
    clearTimeout(flashTimer);
    flashTimer = setTimeout(function () { box.className = "mhint"; }, 7000);
  }
  M.flash = flashHint;

  /* ------------------------------------------------------------ 渲染卡片 */
  function renderCard() {
    var c = dom.card;
    if (!c) return;

    if (st.mode === "standard") {
      var step = STEPS[st.step];
      if (st.step >= STEPS.length) { c.innerHTML = ""; return; }
      var idx = st.step + 1;
      var dots = STEPS.map(function (s, i) {
        return '<i class="' + (i < st.step ? "done" : i === st.step ? "on" : "") + '"></i>';
      }).join("");

      var body;
      if (step.manual) {
        body =
          '<p class="mq">' + QUIZ.q + "</p>" +
          QUIZ.options.map(function (o) {
            return '<button class="mopt" data-k="' + o.k + '">' +
              "<b>" + o.k + "</b>" + o.text + "</button>";
          }).join("");
      } else {
        body = '<p class="mdesc">' + step.desc + "</p>" +
          '<div class="mhint" id="mhint"></div>';
      }

      c.innerHTML =
        '<div class="card mcard">' +
        '<div class="mhead"><span class="mtitle">第 ' + idx + " 步 / 共 " + STEPS.length + " 步</span>" +
        '<span class="mdots">' + dots + "</span></div>" +
        "<h3>" + step.title + "</h3>" +
        body +
        '<div class="mfoot">' +
        '<button class="mbtn" id="mhintbtn">提示 ' + (st.hint > 0 ? "·" + st.hint + "/4" : "") + "</button>" +
        "</div>" +
        (st.hint > 0 ? '<p class="mhintlevel">' + step.hints[st.hint - 1] + "</p>" : "") +
        "</div>";

      var hb = $("mhintbtn");
      if (hb) hb.addEventListener("click", function () { M.useHint(); });
      Array.prototype.forEach.call(c.querySelectorAll(".mopt"), function (b) {
        b.addEventListener("click", function () { answer(b.getAttribute("data-k"), b); });
      });
    } else {
      c.innerHTML =
        '<div class="card mcard">' +
        '<div class="mhead"><span class="mtitle">自由探索</span></div>' +
        "<h3>任务目标</h3>" +
        '<p class="mdesc">' + ((AF.Assembly && !AF.Assembly.isComplete())
          ? "先把装置搭好——烧瓶垫上石棉网，塞上双孔塞，插上分液漏斗和导气管，摆好洗气瓶、集气瓶、性质验证瓶和尾气吸收装置；再制取并收集氯气，验证它的性质，最后按正确顺序结束。"
          : "制取并收集一瓶氯气，验证干燥与湿润条件下漂白性的差异、氯气的氧化性和氯水的酸性，最后按正确顺序结束实验，并说明洗气顺序。") + "</p>" +
        '<p class="mnote">系统不会提示对错。做完后提交，由系统核验结果与过程。</p>' +
        '<div class="mfoot">' +
        '<button class="mbtn primary" id="msubmit">提交核验</button>' +
        "</div></div>";
      var sb = $("msubmit");
      if (sb) sb.addEventListener("click", function () { M.submit(); });
    }
  }

  function answer(k, btn) {
    var opt = null;
    QUIZ.options.forEach(function (o) { if (o.k === k) opt = o; });
    if (!opt) return;
    if (!opt.ok) {
      st.errors++;
      st.log.push({ seq: ++st.seq, t: (performance.now() - st.t0) / 1000, action: "answer", ok: false, code: "WRONG_ANSWER" });
      btn.classList.add("wrong");
      flashHint("再想想：除杂和干燥的先后顺序，取决于哪种杂质必须先除去。", true);
      return;
    }
    btn.classList.add("right");
    st.answered = true;
    st.log.push({ seq: ++st.seq, t: (performance.now() - st.t0) / 1000, action: "answer", ok: true });
    setTimeout(finish, 420);
  }

  /* ------------------------------------------------------------ 核验 */
  function evaluate() {
    var sim = AF.app.sim;
    var issues = [];
    var seen = {};
    function add(e) { if (e && !seen[e.title]) { seen[e.title] = 1; issues.push(e); } }

    var firstReagent = -1, firstLeak = -1;
    st.log.forEach(function (e, i) {
      if (e.action === "leak" && e.ok && firstLeak < 0) firstLeak = i;
      if ((e.action === "mno2" || e.action === "hcl") && e.ok && firstReagent < 0) firstReagent = i;
    });
    if (AF.Assembly && !AF.Assembly.isComplete()) add(ERR.NO_LEAKCHECK);
    if (firstReagent >= 0 && (firstLeak < 0 || firstReagent < firstLeak)) add(ERR.NO_LEAKCHECK);
    if (!sim.leakChecked) add(ERR.NO_LEAKCHECK);
    if (sim.shutOrderOk === false) add(ERR.ORDER_SHUTDOWN);
    if (!sim.mno2Added) add(ERR.NO_MNO2);
    st.log.forEach(function (e) {
      if (e.code === "REPEAT_ADD") add(ERR.REPEAT_ADD);
      if (e.code === "TEST_EARLY") add(ERR.TEST_EARLY);
      if (e.code === "EARLY_LAMP") add(ERR.EARLY_LAMP);
    });

    var collected = sim.collectFill >= 0.98;
    var full = sim.fullTest > 0.5;
    var bleachOk = sim.wetBleach > 0.9 && sim.dryBleach < 0.05;
    var oxOk = sim.kiBlue > 0.8;
    var acidOk = sim.litmusRed > 0.5;
    var resultOk = collected && full && bleachOk && oxOk && acidOk;

    // 风险：氯气逸出或吸收液耗尽
    var risks = [];
    if (sim.escape > 1e-4) risks.push("有氯气逸出到空气中（吸收液已耗尽）。");
    if (!sim.reacted) risks.push("没有真正发生过反应。");

    var score = 100 - st.errors * 10 - st.hintsUsed * 5;
    score = Math.max(0, Math.min(100, score));

    return {
      resultOk: resultOk, issues: issues, risks: risks,
      collected: sim.collectFill, full: sim.fullTest,
      wet: sim.wetBleach, dry: sim.dryBleach,
      ki: sim.kiBlue, acid: sim.litmusRed,
      errors: st.errors, hints: st.hintsUsed, score: score,
      steps: STEPS.length,
      log: st.log.slice()
    };
  }

  M.answerKey = function (k) {
    var b = document.querySelector(".mopt[data-k=\"" + k + "\"]");
    if (b) answer(k, b);
  };

  M.submit = function () {
    st.review = evaluate();
    showReview();
  };

  /* ------------------------------------------------------------ 复盘面板 */
  function showReview() {
    dom.review.classList.add("on");
    paintReview();
  }

  function paintReview() {
    var r = st.review;
    if (!r) return;
    var hide = $("rv-hidecause").checked;
    var pass = r.resultOk && r.issues.length === 0 && r.errors === 0 && r.risks.length === 0;

    var h = "";
    h += '<div class="rv-verdict ' + (pass ? "ok" : "bad") + '">' +
      (pass ? "通过" : (r.resultOk ? "结果对，过程有问题" : "未达到目标")) + "</div>";

    h += '<ul class="rv-checks' + (hide ? " min" : "") + '">';
    h += '<li class="' + (r.collected ? "ok" : "bad") + '"><b>收集</b>' +
      (hide ? "" :
      (r.collected ? "集气瓶已充满氯气（充满度 " + Math.round(r.collected * 100) + "%）"
        : "集气瓶充满度仅 " + Math.round(r.collected * 100) + "%") +
      (r.full > 0.5 ? "，验满试纸变蓝" : "，验满试纸未变蓝")) + "</li>";
    h += '<li class="' + (r.wet > 0.9 && r.dry < 0.05 ? "ok" : "bad") + '"><b>漂白性</b>' +
      (hide ? "" :
      (r.wet > 0.9 && r.dry < 0.05
        ? "湿润布条褪色，干燥布条不褪色——对照成立"
        : "湿润布条褪色 " + Math.round(r.wet * 100) + "%，干燥布条褪色 " + Math.round(r.dry * 100) + "%")) + "</li>";
    h += '<li class="' + (r.ki > 0.8 ? "ok" : "bad") + '"><b>氧化性</b>' +
      (hide ? "" : (r.ki > 0.8 ? "湿润淀粉-KI 试纸变蓝" : "淀粉-KI 试纸未变蓝")) + "</li>";
    h += '<li class="' + (r.acid > 0.5 ? "ok" : "bad") + '"><b>酸性</b>' +
      (hide ? "" : (r.acid > 0.5 ? "湿润蓝色石蕊试纸先变红" : "石蕊试纸未变红")) + "</li>";
    h += '<li class="' + (r.issues.length ? "bad" : "ok") + '"><b>过程核验</b>' +
      (hide ? "" :
      (r.issues.length ? "发现 " + r.issues.length + " 处问题"
        : (r.log.length ? "关键步骤顺序正确" : "未检测到操作"))) + "</li>";
    h += '<li class="' + (r.risks.length ? "bad" : "ok") + '"><b>风险核验</b>' +
      (hide ? "" : (r.risks.length ? r.risks.join(" ") : "未发现危险操作，氯气全部被 NaOH 吸收")) + "</li>";
    h += "</ul>";

    if (r.issues.length) {
      h += '<div class="rv-issues">';
      r.issues.forEach(function (it, i) {
        h += '<div class="rv-issue"><div class="rvi-h">问题 ' + (i + 1) + " · " + it.title + "</div>";
        if (!hide) {
          h += "<p>出现在" + (st.mode === "explore" ? "操作" : "第 " + it.step + " 步") +
            "，涉及变量「" + it.varName + "」，影响结果「" + it.effect + "」。</p>" +
            '<p class="rvi-c">' + it.cause + "</p>";
        }
        h += "</div>";
      });
      h += "</div>";
    }

    if (st.mode === "standard") {
      h += '<div class="rv-score"><span>步骤完成度 <b>' + (r.resultOk ? r.steps + " / " + r.steps : "未完成") + "</b></span>" +
        "<span>错误 <b>" + r.errors + "</b></span>" +
        "<span>提示 <b>" + r.hints + "</b></span>" +
        '<span>规范分 <b class="big">' + r.score + "</b></span></div>";
    }

    h += '<div class="rv-tl"><h4>操作时间轴</h4><ul>';
    var NAME = {
      leak: "检查气密性", mno2: "加二氧化锰", hcl: "加浓盐酸", cock: "分液漏斗活塞",
      lamp: "酒精灯", test: "验满", answer: "作答", x: "操作"
    };
    r.log.forEach(function (e) {
      var name = NAME[e.action] || e.action;
      var mark = e.ok === false ? "bad" : "ok";
      h += '<li class="' + mark + '"><span class="t">' + fmt(e.t) + "</span>" + name +
        (e.title ? " · " + e.title : "") + "</li>";
    });
    if (!r.log.length) h += "<li>（没有记录到操作）</li>";
    h += "</ul></div>";

    $("rv-body").innerHTML = h;
  }

  /* ------------------------------------------------------------ 每帧 */
  M.update = function () {
    if (!st || st.mode !== "standard" || st.finished) return;
    var before = st.step;
    advance();
    if (st.step !== before && st.step < STEPS.length) renderCard();
  };

  M.reset = function () {
    applyAssemblyStep();
    st.step = 0; st.hint = 0; st.hintsUsed = 0; st.errors = 0;
    st.answered = false; st.log = []; st.seq = 0; st.finished = false;
    st.t0 = performance.now();
    dom.review.classList.remove("on");
    renderCard();
  };

  M.stepCount = function () { return STEPS.length; };
  M.currentStepId = function () { var s = currentStep(); return s ? s.id : null; };

  AF.Modes = M;
})(window.AF);
