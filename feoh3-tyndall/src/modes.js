/* modes.js — 标准模式 / 探索模式 + 操作日志 + 核验与复盘 */
window.AF = window.AF || {};
(function (AF) {
  "use strict";

  var M = {};
  var st = null;
  var dom = {};

  /* ------------------------------------------------------------ 步骤定义 */
  // 每一步四段：op 操作 / pheno 现象 / prin 原理 / eq 方程式。hints 是四级提示。
  var STEPS = [
    {
      id: "water",
      acts: ["pour"],
      title: "加入 40 mL 蒸馏水",
      op: "把蒸馏水试剂瓶的瓶塞取下，倾斜瓶口，向 100 mL 小烧杯里加入 40 mL 蒸馏水。",
      pheno: "无色透明的液体沿瓶口流进烧杯，液面平稳上升到 40 mL 刻度线附近。",
      prin: "必须用蒸馏水。自来水里含有 Cl⁻、SO₄²⁻、HCO₃⁻ 等电解质，会中和胶体粒子所带的正电荷，使后面制得的 Fe(OH)₃ 胶体聚沉。",
      done: function (s) { return Math.abs(s.water - 40) <= 0.5; },
      hints: [
        "这一步还缺一个动作。",
        "烧杯里还没有水。",
        "本实验要用 40 mL 蒸馏水，而且必须是蒸馏水——自来水里的电解质会让后面制得的胶体聚沉。",
        "按住蒸馏水试剂瓶，拖到烧杯口上方，瓶口一倾斜就自动倒水，加到 40 mL 会自动停。"
      ]
    },
    {
      id: "light",
      acts: ["lamp"],
      title: "点燃酒精灯",
      op: "取下灯帽放在台面上，划火柴点燃酒精灯，用外焰加热石棉网。",
      pheno: "灯芯上先冒出一缕白烟，随即出现淡蓝色的内焰和橙黄色的外焰。",
      prin: "酒精灯的外焰温度最高，用外焰加热石棉网，石棉网再把热量均匀地传给烧杯底部。",
      done: function (s) { return s.lampOn; },
      hints: [
        "这一步还缺一个动作。",
        "水已经加好了，但还没有开始加热。",
        "FeCl₃ 的水解需要高温。先取下灯帽，再用火柴点燃酒精灯，用外焰加热石棉网。",
        "按住酒精灯帽往上提，把它放到台面上；再点一下酒精灯，火焰就会点着。"
      ]
    },
    {
      id: "boil",
      acts: [],
      title: "加热至水沸腾",
      op: "继续加热，观察烧杯里的气泡和液面。",
      pheno: "沸腾前杯底附着的小气泡越往上越小，到液面就消失；水开后气泡越往上越大，液面翻腾，杯口上方有白色水汽，内壁挂满细密水珠。",
      prin: "沸腾前水温还没到 100 ℃，气泡里的水蒸气遇到上层较冷的液体就收缩，所以越往上越小；沸腾时整杯水都达到沸点，气泡里的水蒸气不断膨胀，所以越往上越大。",
      done: function (s) { return s.T >= 99.5 && s.boil >= 0.6; },
      hints: [
        "继续观察，水还没有开。",
        "水温还没有到 100 ℃。",
        "沸腾的标志是：杯底的气泡越往上越大、液面翻腾、杯口有白色水汽。沸腾前的气泡则是越往上越小。",
        "等水温升到 100 ℃、气泡明显变大即可。火力可以在右侧面板里调。"
      ]
    },
    {
      id: "drip",
      acts: ["fill", "drop"],
      title: "逐滴加入 5~6 滴饱和 FeCl₃ 溶液",
      op: "用胶头滴管吸取饱和 FeCl₃ 溶液，移到烧杯口正上方悬空，逐滴加入 5~6 滴。",
      pheno: "滴管尖端挂出液滴，落下后液面起一圈涟漪；滴入处先出现一小团棕黄色，随即扩散开。",
      prin: "必须逐滴加入饱和溶液。一次倒进去会使局部 Fe³⁺ 浓度过大，直接生成 Fe(OH)₃ 沉淀，得到的是悬浊液而不是胶体。滴管不能伸进烧杯，也不能碰杯壁。",
      eq: "FeCl<sub>3</sub> + 3H<sub>2</sub>O —Δ→ Fe(OH)<sub>3</sub>(胶体) + 3HCl",
      done: function (s) { return s.drops >= 5 && s.drops <= 6; },
      hints: [
        "这一步还缺一个动作。",
        "滴管里还没有 FeCl₃ 溶液，或者还没有滴够 5 滴。",
        "用胶头滴管吸取饱和 FeCl₃ 溶液，移到烧杯口正上方悬空逐滴加入 5~6 滴。滴管不能伸进烧杯，更不能碰到杯壁。",
        "按住滴管拖到 FeCl₃ 试剂瓶口上方吸液，再拖到烧杯口上方悬空滴加。"
      ]
    },
    {
      id: "brown",
      acts: ["cap", "lamp"],
      title: "煮沸至红褐色，熄灭酒精灯",
      op: "继续煮沸，等液体变成红褐色后立即熄灭酒精灯，并盖上灯帽。",
      pheno: "液体由无色变成浅黄，再变成棕黄，最后变成红褐色，但始终澄清透明，没有沉淀。",
      prin: "Fe³⁺ 水解生成直径 1~100 nm 的 Fe(OH)₃ 胶体粒子。红褐色一出现就要停止加热——继续久热，胶体粒子会碰撞聚沉。熄灭时用灯帽盖灭，不能用嘴吹。",
      eq: "FeCl<sub>3</sub> + 3H<sub>2</sub>O —Δ→ Fe(OH)<sub>3</sub>(胶体) + 3HCl",
      done: function (s) { return s.colloid >= 0.95 && !s.lampOn && s.capped; },
      hints: [
        "这一步还缺一个动作。",
        "液体还没有变成红褐色，或者酒精灯还没有熄灭。",
        "继续煮沸，液体会由浅黄变成棕黄，最后变成红褐色并保持澄清。红褐色一出现就要立即停止加热，久热会使胶体聚沉。",
        "等颜色变成红褐色以后，按住灯帽拖回酒精灯上盖灭。"
      ]
    },
    {
      id: "move",
      acts: ["move"],
      title: "把烧杯取下放到台面上",
      op: "把烧杯从石棉网上取下来，放到台面上，和三只对照烧杯排成一排。",
      pheno: "烧杯离开石棉网，杯内的气泡很快停止，杯口的水汽逐渐消散。",
      prin: "酒精灯已经熄灭，烧杯不再烫手，可以直接拿。四只烧杯排成一排，激光才能水平地依次穿过。",
      done: function (s) { return s.beakerOnBench; },
      hints: [
        "这一步还缺一个动作。",
        "烧杯还放在石棉网上。",
        "把烧杯从石棉网上取下来，放到台面上最左边的空位，和三只对照烧杯排成一排。",
        "按住烧杯，拖到台面上最左边的空位，靠近会自动吸附。"
      ]
    },
    {
      id: "tyndall",
      acts: ["laser"],
      title: "用红色激光笔照射 Fe(OH)₃ 胶体",
      op: "在暗处用红色激光笔水平照射 Fe(OH)₃ 胶体，从与光束垂直的方向观察。",
      pheno: "激光在空气里几乎看不见，进入胶体后出现一条贯穿杯内的光亮红色通路，对面内壁还有一个红点。",
      prin: "胶体粒子的直径在 1~100 nm，小于可见光波长，对光发生散射，于是光束在胶体中留下一条光亮的「通路」——这就是丁达尔效应。",
      done: function (s) { return s.seen.colloid; },
      hints: [
        "这一步还缺一个动作。",
        "激光笔还没有照到 Fe(OH)₃ 胶体。",
        "在暗处用红色激光笔水平照射胶体，从侧面（与光束垂直的方向）观察。胶体里会出现一条光亮的通路。",
        "按住激光笔拖到胶体烧杯的左侧，按住不放，激光就会打开；光路保持 1 秒以上才算观察到。"
      ]
    },
    {
      id: "cmp1",
      acts: ["laser"],
      title: "照射 NaCl 溶液和 CuSO₄ 溶液",
      op: "把激光笔依次移到 NaCl 溶液和 CuSO₄ 溶液的左侧，水平照射。",
      pheno: "光束直接穿过两只烧杯，液体里看不到光路，只有对面内壁上各有一个光点。",
      prin: "溶液里的 Na⁺、Cl⁻、Cu²⁺、SO₄²⁻ 直径都小于 1 nm，对红光的散射弱到看不见。浓 CuSO₄ 溶液对绿光和蓝紫光有弱散射，所以对照必须用红色激光。",
      done: function (s) { return s.seen.nacl && s.seen.cuso4; },
      hints: [
        "这一步还缺一个动作。",
        "NaCl 溶液或 CuSO₄ 溶液还没有被照射到。",
        "把激光笔依次移到 NaCl 溶液和 CuSO₄ 溶液的左侧照射。溶液中的粒子直径小于 1 nm，对红光几乎不散射，看不到光路。",
        "按住激光笔拖到第二只、第三只烧杯的左侧，按住不放。"
      ]
    },
    {
      id: "cmp2",
      acts: ["laser"],
      title: "照射蒸馏水",
      op: "把激光笔移到蒸馏水烧杯的左侧，水平照射。",
      pheno: "光束穿过蒸馏水，液体里同样没有光路。",
      prin: "纯水里只有水分子，直径远小于可见光波长，没有散射。和 NaCl 溶液一起说明：溶液和纯水都不产生丁达尔效应。",
      done: function (s) { return s.seen.water; },
      hints: [
        "这一步还缺一个动作。",
        "蒸馏水还没有被照射到。",
        "最后照射蒸馏水。纯水里只有水分子，直径远小于可见光波长，同样没有光路。",
        "按住激光笔拖到最右边那只烧杯的左侧，按住不放。"
      ]
    },
    {
      id: "quiz",
      manual: true,
      acts: [],
      title: "思考题",
      hints: []
    }
  ];

  var QUIZ = [
    {
      q: "制备 Fe(OH)₃ 胶体时，下列操作正确的是？",
      options: [
        { k: "A", text: "向沸水中一次性加入约 5 mL 饱和 FeCl₃ 溶液", ok: false },
        { k: "B", text: "向沸水中逐滴加入 5~6 滴饱和 FeCl₃ 溶液，并用玻璃棒不断搅拌", ok: false },
        { k: "C", text: "向沸水中逐滴加入 5~6 滴饱和 FeCl₃ 溶液，不搅拌，待液体呈红褐色后停止加热", ok: true }
      ],
      why: "一次性加入会使局部 Fe³⁺ 浓度过大，直接生成 Fe(OH)₃ 沉淀；用玻璃棒搅拌会让胶体粒子碰撞加剧而聚沉。"
    },
    {
      q: "观察丁达尔效应时，正确的做法是？",
      options: [
        { k: "A", text: "在明亮处用激光笔从烧杯上方竖直照下去", ok: false },
        { k: "B", text: "在暗处用激光笔水平照射烧杯，在与光束垂直的方向观察", ok: true },
        { k: "C", text: "在暗处用激光笔水平照射烧杯，正对激光器的出光口观察", ok: false }
      ],
      why: "环境光太强会淹没散射光；正对出光口既会被直射光晃眼，又有伤眼的危险。"
    },
    {
      q: "把 Fe(OH)₃ 胶体换成 Fe(OH)₃ 悬浊液（沉淀），再用激光笔照射，会看到什么？",
      options: [
        { k: "A", text: "没有光路，因为只有胶体才有丁达尔效应", ok: false },
        { k: "B", text: "仍然有光路，而且往往更明显", ok: true },
        { k: "C", text: "有光路，但会立刻消失", ok: false }
      ],
      why: "悬浊液的粒子更大，散射更强，同样有光路。所以「有光路」不等于一定是胶体。"
    }
  ];

  var ERR = {
    OUT_OF_ORDER: {
      title: "步骤顺序不对",
      step: 1,
      varName: "实验顺序",
      effect: "现象出不来",
      cause: "实验必须按顺序做：后面的操作依赖前面的结果，跳步会让现象出不来。",
      hint: "这一步还没轮到，先把当前步骤做完。"
    },
    REPEAT_POUR: {
      title: "蒸馏水已经加够了",
      step: 1,
      varName: "加水量",
      effect: "加水量超过 40 mL",
      cause: "烧杯里已经有 40 mL 蒸馏水，再倒就超过规定的用量了。",
      hint: "烧杯里的水已经够了，不用再倒。"
    },
    DRIP_BEFORE_BOIL: {
      title: "水还没沸腾就滴加 FeCl₃",
      step: 4,
      varName: "水温",
      effect: "成胶失败",
      cause: "FeCl₃ 的水解需要高温。水没沸腾时水解几乎不进行，液体始终是浅黄色，制不出胶体。",
      hint: "等水沸腾以后再滴加 FeCl₃ 溶液。"
    },
    TOO_MANY_DROPS: {
      title: "FeCl₃ 溶液滴加过多",
      step: 4,
      varName: "FeCl₃ 用量",
      effect: "生成沉淀",
      cause: "教材规定只加 5~6 滴。滴得过多会使局部 Fe³⁺ 浓度过大，直接生成 Fe(OH)₃ 沉淀，得到的是悬浊液。",
      hint: "5~6 滴就够了，不能再多滴。"
    },
    EARLY_CAP: {
      title: "红褐色还没出现就熄灯",
      step: 5,
      varName: "胶体粒子浓度",
      effect: "制不出胶体",
      cause: "液体要继续煮沸到红褐色才算成胶。过早熄灯，Fe³⁺ 水解不充分，胶体粒子太少。",
      hint: "等液体变成红褐色再熄灭酒精灯。"
    },
    MOVE_HOT: {
      title: "灯没熄灭就取下烧杯",
      step: 6,
      varName: "烧杯温度",
      effect: "烫伤风险",
      cause: "酒精灯还亮着时烧杯底部温度很高，直接用手拿会烫伤。必须先熄灭酒精灯，等烧杯冷却下来再取。",
      hint: "先把酒精灯熄灭，再取烧杯。"
    },
    STIR: {
      title: "不能用玻璃棒搅拌",
      step: 4,
      varName: "胶体稳定性",
      effect: "胶体聚沉",
      cause: "搅拌会让胶体粒子碰撞加剧而聚沉，杯底出现红褐色沉淀，得到的就不是胶体了。加热时水本身的对流已经足够均匀。",
      hint: "胶体不能搅拌。加热时水本身的对流已经足够均匀。"
    },
    TAP_WATER: {
      title: "用了自来水",
      step: 1,
      varName: "水的种类",
      effect: "胶体聚沉",
      cause: "自来水里含有 Cl⁻、SO₄²⁻、HCO₃⁻ 等电解质，会中和胶体粒子所带的正电荷，使 Fe(OH)₃ 胶体聚沉，杯底出现红褐色沉淀。",
      hint: "制备胶体必须用蒸馏水。"
    },
    DILUTE: {
      title: "用了稀 FeCl₃ 溶液",
      step: 4,
      varName: "FeCl₃ 浓度",
      effect: "光路极弱",
      cause: "稀溶液水解生成的胶体粒子太少，液体只呈浅黄色，散射强度不到正常情况的四分之一。",
      hint: "必须用饱和 FeCl₃ 溶液。"
    },
    OVERHEAT: {
      title: "红褐色后继续长时间加热",
      step: 5,
      varName: "加热时间",
      effect: "胶体聚沉",
      cause: "胶体粒子在高温下碰撞加剧，长时间加热会使胶体聚沉，出现红褐色沉淀。",
      hint: "液体一变成红褐色就要立即停止加热。"
    },
    DRIP_COLD: {
      title: "水没沸腾就滴加 FeCl₃",
      step: 4,
      varName: "水温",
      effect: "成胶失败",
      cause: "FeCl₃ 的水解需要高温。水没沸腾时水解几乎不进行，液体始终是浅黄色。",
      hint: "必须等水沸腾后再滴加。"
    },
    LASER_COLOR: {
      title: "用绿光或蓝紫光照射 CuSO₄ 溶液",
      step: 8,
      varName: "激光波长",
      effect: "出现弱光路，干扰结论",
      cause: "浓 CuSO₄ 溶液对绿光和蓝紫光有弱散射，会出现一条弱光路，干扰「溶液没有丁达尔效应」的结论。教材把对照溶液由 CuSO₄ 改为 NaCl 就是这个原因。",
      hint: "对照实验必须用红色激光笔。"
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
      qi: 0,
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
    var host = document.getElementById("topbar") || document.body;
    host.insertBefore(bar, host.firstChild);
    dom.bar = bar;
    bar.addEventListener("click", function (e) {
      var b = e.target.closest("button");
      if (!b) return;
      setMode(b.getAttribute("data-mode"));
    });
  }

  function buildCard() {
    dom.card = document.getElementById("rail-left");
    if (!dom.card) {
      var card = document.createElement("section");
      card.id = "rail-left";
      document.body.appendChild(card);
      dom.card = card;
    }
    dom.card.addEventListener("click", function (e) {
      var li = e.target.closest(".st-list li");
      if (!li) return;
      st.view = Number(li.getAttribute("data-i"));
      renderRail();
    });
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
    st.view = 0;
    st.hint = 0;
    st.hintsUsed = 0;
    st.errors = 0;
    st.answered = false;
    st.qi = 0;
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
    acts: [],
    title: "组装装置",
    desc: "把石棉网平放到铁圈上，把酒精灯放到铁圈正下方，再把 100 mL 小烧杯放到石棉网上，最后把蒸馏水和饱和 FeCl₃ 溶液两瓶试剂摆到台面上。",
    done: function () { return !AF.Assembly || AF.Assembly.isComplete(); },
    hints: [
      "装置还没装完。",
      "铁圈上还空着，石棉网、酒精灯、小烧杯和两瓶试剂都还摆在台面上。",
      "先放石棉网——小烧杯要垫在石棉网上才能加热；酒精灯要放在铁圈正下方；最后把两瓶试剂摆到指定位置。",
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
    var before = st.step;
    while (st.step < STEPS.length && !STEPS[st.step].manual && STEPS[st.step].done(AF.app.sim)) {
      st.step++;
      st.hint = 0;
    }
    if (st.step !== before) {
      st.view = st.step;
      if (M.onAdvance) M.onAdvance(st.step);   // 新一步开始：主程序在这里存一个存档点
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

    // 玻璃棒不属于任何一步：标准模式下直接拦下
    if (action === "stir") bad = "STIR";
    // 这一步还没轮到的动作直接拦下：后面的操作依赖前面的结果
    else if (allowedActs().indexOf(action) < 0) bad = "OUT_OF_ORDER";
    else if (action === "pour") {
      if (sim.water >= 39.5) bad = "REPEAT_POUR";
    } else if (action === "drop") {
      if (!sim.hot()) bad = "DRIP_BEFORE_BOIL";
      else if (sim.drops >= 6) bad = "TOO_MANY_DROPS";
    } else if (action === "cap") {
      if (sim.colloid < 0.95) bad = "EARLY_CAP";
    } else if (action === "move") {
      if (sim.lampOn) bad = "MOVE_HOT";
    }

    if (bad) { fail(bad); return false; }
    record(action, true);
    return true;
  };

  // 已经做到第 st.step 步时，允许出现的动作：当前步骤和之前所有步骤的动作
  function allowedActs() {
    var u = [];
    for (var i = 0; i <= st.step && i < STEPS.length; i++) {
      (STEPS[i].acts || []).forEach(function (a) { if (u.indexOf(a) < 0) u.push(a); });
    }
    return u;
  }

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

  // 环境事件（例如灯没灭就取烧杯）：不进守卫，只记账
  M.event = function (code) {
    var e = ERR[code];
    if (!e) return;
    st.errors++;
    st.log.push({
      seq: ++st.seq, t: (performance.now() - st.t0) / 1000,
      action: "move", ok: false, code: code, title: e.title
    });
    if (st.mode === "standard") flashHint(e.hint, true);
  };

  /* ------------------------------------------------------------ 提示 */
  M.useHint = function () {
    var step = currentStep();
    if (!step) return;
    st.hint = Math.min(4, st.hint + 1);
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

  /* ------------------------------------------------------------ 渲染步骤栏 */
  function sec(title, text, cls) {
    if (!text) return "";
    return '<div class="st-sec"><b>' + title + '</b><p' + (cls ? ' class="' + cls + '"' : "") +
      ">" + text + "</p></div>";
  }

  function renderRail() {
    var c = dom.card;
    if (!c) return;

    if (st.mode === "standard") {
      var n = STEPS.length;
      if (st.step >= n) { c.innerHTML = ""; return; }
      var vi = (st.view == null || st.view >= n || st.view < 0) ? st.step : st.view;
      var shown = STEPS[vi];
      var cur = STEPS[st.step];

      var dots = STEPS.map(function (s, i) {
        return '<i class="' + (i < st.step ? "done" : i === st.step ? "on" : "") + '"></i>';
      }).join("");

      var list = STEPS.map(function (s, i) {
        return '<li data-i="' + i + '" class="' +
          (i < st.step ? "done" : i === st.step ? "on" : "") +
          (i === vi ? " sel" : "") + '"><span class="n">' + (i + 1) + "</span>" +
          "<span>" + s.title + "</span></li>";
      }).join("");

      var body;
      if (shown.manual) {
        var q = QUIZ[Math.min(st.qi, QUIZ.length - 1)];
        body = '<p class="mq">（第 ' + (Math.min(st.qi, QUIZ.length - 1) + 1) + " / " + QUIZ.length + " 题）" + q.q + "</p>";
        if (vi === st.step) {
          body += q.options.map(function (o) {
            return '<button class="mopt" data-k="' + o.k + '">' +
              "<b>" + o.k + "</b>" + o.text + "</button>";
          }).join("");
        }
        body += '<div class="mhint" id="mhint"></div>';
      } else {
        body =
          sec("操作", shown.op || shown.desc) +
          sec("现象", shown.pheno, "wait") +
          sec("原理", shown.prin) +
          sec("方程式", shown.eq, "eq") +
          '<div class="mhint" id="mhint"></div>';
      }

      var hintBtn = (vi === st.step && !shown.manual)
        ? '<button class="mbtn" id="mhintbtn">提示' + (st.hint > 0 ? " ·" + st.hint + "/4" : "") + "</button>"
        : "";

      c.innerHTML =
        '<div class="st-head"><span class="mtitle">标准模式 · ' + (st.step + 1) + " / " + n +
        '</span><span class="mdots">' + dots + "</span></div>" +
        '<ol class="st-list">' + list + "</ol>" +
        '<div class="st-detail">' +
        "<h3>" + shown.title + "<em>" +
        (vi === st.step ? "当前步骤" : "第 " + (vi + 1) + " 步 · 仅供参考") + "</em></h3>" +
        body +
        (vi === st.step && st.hint > 0 && !shown.manual
          ? '<p class="mhintlevel">' + cur.hints[st.hint - 1] + "</p>" : "") +
        '<div class="mfoot">' + hintBtn + "</div>" +
        "</div>";

      var hb = $("mhintbtn");
      if (hb) hb.addEventListener("click", function () { M.useHint(); });
      Array.prototype.forEach.call(c.querySelectorAll(".mopt"), function (b) {
        b.addEventListener("click", function () { answer(b.getAttribute("data-k"), b); });
      });
    } else {
      c.innerHTML =
        '<div class="st-head"><span class="mtitle">探索模式</span></div>' +
        '<div class="st-detail">' +
        "<h3>任务目标<em>不判对错，做完再核验</em></h3>" +
        '<div class="st-sec"><b>目标</b><p>' + ((AF.Assembly && !AF.Assembly.isComplete())
          ? "先把装置搭好——石棉网放到铁圈上，酒精灯放到铁圈下面，小烧杯放到石棉网上，两瓶试剂摆到台面上；再制取 Fe(OH)₃ 胶体，观察丁达尔效应并和三只对照烧杯比较。"
          : "制取 Fe(OH)₃ 胶体：向 40 mL 沸水中逐滴加入 5~6 滴饱和 FeCl₃ 溶液，煮沸至红褐色后停止加热；再把烧杯取下放到台面上，用红色激光笔依次照射胶体和 NaCl 溶液、CuSO₄ 溶液、蒸馏水。") +
        "</p></div>" +
        '<div class="st-sec"><b>提示</b><p>右侧面板可以调参数：把水换成自来水、把 FeCl₃ 换成稀溶液、把激光换成绿光，看看会发生什么。也可以试试多滴几滴、用玻璃棒搅拌、或者红褐色以后继续煮沸。</p></div>' +
        '<p class="mnote">系统不会提示对错。做完后提交，由系统核验结果与过程。</p>' +
        '<div class="mfoot"><button class="mbtn primary" id="msubmit">提交核验</button></div>' +
        "</div>";
      var sb = $("msubmit");
      if (sb) sb.addEventListener("click", function () { M.submit(); });
    }
  }
  var renderCard = renderRail;

  function answer(k, btn) {
    var q = QUIZ[Math.min(st.qi, QUIZ.length - 1)];
    var opt = null;
    q.options.forEach(function (o) { if (o.k === k) opt = o; });
    if (!opt) return;
    if (!opt.ok) {
      st.errors++;
      st.log.push({ seq: ++st.seq, t: (performance.now() - st.t0) / 1000, action: "answer", ok: false, code: "WRONG_ANSWER" });
      if (btn) btn.classList.add("wrong");
      flashHint("再想想：" + q.why, true);
      return;
    }
    if (btn) btn.classList.add("right");
    st.log.push({ seq: ++st.seq, t: (performance.now() - st.t0) / 1000, action: "answer", ok: true });
    st.qi++;
    st.answered = st.qi >= QUIZ.length;
    setTimeout(function () {
      if (st.qi >= QUIZ.length) finish();
      else renderCard();
    }, 420);
  }

  /* ------------------------------------------------------------ 核验 */
  function evaluate() {
    var sim = AF.app.sim;
    var issues = [];
    var seen = {};
    function add(e) { if (e && !seen[e.title]) { seen[e.title] = 1; issues.push(e); } }

    if (AF.Assembly && !AF.Assembly.isComplete()) add(ERR.OUT_OF_ORDER);
    if (sim.P.waterKind === "tap" && sim.water > 0.5) add(ERR.TAP_WATER);
    if (sim.P.fecl3Conc === "dilute" && sim.drops > 0) add(ERR.DILUTE);
    if (sim.drops > 8) add(ERR.TOO_MANY_DROPS);
    if (sim.stir > 0.5) add(ERR.STIR);
    if (sim.overheat > 12) add(ERR.OVERHEAT);
    if (sim.dripCold > 0) add(ERR.DRIP_COLD);
    if (sim.P.laserColor !== "red" && sim.seen.cuso4) add(ERR.LASER_COLOR);
    st.log.forEach(function (e) {
      if (e.code === "REPEAT_POUR") add(ERR.REPEAT_POUR);
      if (e.code === "EARLY_CAP") add(ERR.EARLY_CAP);
      if (e.code === "DRIP_BEFORE_BOIL") add(ERR.DRIP_COLD);
      if (e.code === "STIR") add(ERR.STIR);
    });

    var colloidOk = sim.colloid >= 0.95 && sim.floc < 0.5;
    var doseOk = sim.drops >= 5 && sim.drops <= 8;
    var tynOk = !!sim.seen.colloid;
    var cmpOk = !!(sim.seen.nacl && sim.seen.cuso4 && sim.seen.water);
    var resultOk = colloidOk && doseOk && tynOk && cmpOk && sim.beakerOnBench;

    var risks = [];
    if (sim.moveHot) risks.push("酒精灯还没熄灭就取下烧杯，存在烫伤风险。");

    var score = 100 - st.errors * 10 - st.hintsUsed * 5;
    score = Math.max(0, Math.min(100, score));

    return {
      resultOk: resultOk, issues: issues, risks: risks,
      colloid: sim.colloid, floc: sim.floc, drops: sim.drops, T: sim.T,
      colloidOk: colloidOk, doseOk: doseOk, tynOk: tynOk, cmpOk: cmpOk,
      errors: st.errors, hints: st.hintsUsed, score: score,
      steps: STEPS.length,
      log: st.log.slice()
    };
  }

  M.answerKey = function (k) {
    String(k).split(",").forEach(function (one) {
      var key = one.trim().toUpperCase();
      if (!key) return;
      var b = document.querySelector(".mopt[data-k=\"" + key + "\"]");
      if (b) answer(key, b);
    });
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
    h += '<li class="' + (r.colloidOk ? "ok" : "bad") + '"><b>胶体</b>' +
      (hide ? "" :
      (r.colloidOk ? "制得了红褐色、澄清透明的 Fe(OH)₃ 胶体"
        : (r.floc >= 0.5 ? "胶体已聚沉，杯底出现红褐色沉淀，得到的不是胶体"
          : "胶体粒子浓度只有 " + Math.round(r.colloid * 100) + "%，没有制得胶体"))) + "</li>";
    h += '<li class="' + (r.doseOk ? "ok" : "bad") + '"><b>用量</b>' +
      (hide ? "" :
      (r.doseOk ? "共滴加 " + r.drops + " 滴饱和 FeCl₃ 溶液"
        : "共滴加 " + r.drops + " 滴，不在 5~6 滴的规定范围内")) + "</li>";
    h += '<li class="' + (r.tynOk ? "ok" : "bad") + '"><b>丁达尔效应</b>' +
      (hide ? "" :
      (r.tynOk ? "Fe(OH)₃ 胶体中出现一条光亮的光路" : "没有观察到胶体中的光路")) + "</li>";
    h += '<li class="' + (r.cmpOk ? "ok" : "bad") + '"><b>对照</b>' +
      (hide ? "" :
      (r.cmpOk ? "NaCl 溶液、CuSO₄ 溶液、蒸馏水中都没有光路"
        : "还有对照烧杯没有被激光照射到")) + "</li>";
    h += '<li class="' + (r.issues.length ? "bad" : "ok") + '"><b>过程核验</b>' +
      (hide ? "" :
      (r.issues.length ? "发现 " + r.issues.length + " 处问题"
        : (r.log.length ? "关键步骤顺序正确" : "未检测到操作"))) + "</li>";
    h += '<li class="' + (r.risks.length ? "bad" : "ok") + '"><b>风险核验</b>' +
      (hide ? "" : (r.risks.length ? r.risks.join(" ") : "未发现危险操作")) + "</li>";
    h += "</ul>";

    if (r.issues.length) {
      h += '<div class="rv-issues">';
      r.issues.forEach(function (it, i) {
        h += '<div class="rv-issue"><div class="rvi-h">问题 ' + (i + 1) + " · " + it.title + "</div>";
        if (!hide) {
          h += "<p>涉及变量「" + it.varName + "」，影响结果「" + it.effect + "」。</p>" +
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
      place: "组装装置", pour: "加蒸馏水", lamp: "点燃酒精灯", cap: "盖灯帽熄灯",
      fill: "吸取 FeCl₃ 溶液", drop: "滴加 FeCl₃ 溶液", move: "取下烧杯",
      laser: "打开激光笔", stir: "用玻璃棒搅拌", answer: "作答", x: "操作"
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
    st.step = 0; st.view = 0; st.hint = 0; st.hintsUsed = 0; st.errors = 0;
    st.answered = false; st.qi = 0; st.log = []; st.seq = 0; st.finished = false;
    st.t0 = performance.now();
    dom.review.classList.remove("on");
    renderCard();
  };

  M.stepCount = function () { return STEPS.length; };
  M.currentStepId = function () { var s = currentStep(); return s ? s.id : null; };
  M.stepIndex = function () { return st ? st.step : 0; };
  M.quizCount = function () { return QUIZ.length; };
  M.quizIndex = function () { return st ? st.qi : 0; };

  // 当前步骤要求照射的下一只烧杯（标准模式给底部按钮和演示用）
  M.nextLaserTarget = function () {
    if (!st || st.mode !== "standard") return null;
    var s = AF.app.sim;
    var id = (STEPS[st.step] || {}).id;
    if (id === "tyndall") return "colloid";
    if (id === "cmp1") return s.seen.nacl ? (s.seen.cuso4 ? null : "cuso4") : "nacl";
    if (id === "cmp2") return "water";
    return null;
  };

  /* 当前步骤允许出现的底部按钮：标准模式只给这一步用得上的动作，
     观察型步骤（没有动作）给出到目前为止用过的动作，免得学生卡住时无从下手。
     这些按钮现在是「演示这一步」——忘了怎么做时看一遍，然后重置这一步自己拖一遍。
     探索模式一个步骤按钮都不给：学生凭记忆自己做。返回 null 表示不限制。 */
  M.acts = function () {
    if (!st) return null;
    if (st.mode !== "standard") return [];
    var s = STEPS[st.step];
    if (!s) return null;
    if (s.manual) return [];
    if (s.acts && s.acts.length) return s.acts;
    return allowedActs();
  };
  M.isDone = function (i) { return !!st && i < st.step; };

  // 重置这一步：回到这一步开始时的状态（存档点由主程序持有）
  M.rewind = function (i) {
    st.step = Math.max(0, Math.min(i, STEPS.length - 1));
    st.view = st.step;
    st.hint = 0;
    st.finished = false;
    if (STEPS[st.step].manual) st.qi = 0;
    dom.review.classList.remove("on");
    renderCard();
  };

  AF.Modes = M;
})(window.AF);
