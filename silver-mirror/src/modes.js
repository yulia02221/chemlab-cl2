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
      id: "wash",
      acts: ["wash", "shake", "dump", "rinse"],
      title: "洗涤试管",
      op: "先倒入稀 NaOH 溶液润洗并振荡，倒掉；再倒入蒸馏水冲洗，再倒掉。",
      pheno: "洗过的试管内壁水膜均匀、不挂水珠。",
      prin: "银镜必须长在洁净的管壁上。管壁上有油污或杂质时，银的晶核长不上去，只能在溶液里聚成黑色银粉。",
      done: function (s) { return s.clean >= 2 && s.vTube <= 1e-9; },
      hints: [
        "这一步还缺动作。",
        "试管里还有洗液，或者只洗了一遍。",
        "银镜对试管洁净度要求很高：先用稀 NaOH 溶液润洗（倒入 → 振荡 → 倒掉），再用蒸馏水冲洗（倒入 → 倒掉）。两遍都做完，试管才算洗净。",
        "按住「氢氧化钠」瓶拖到试管口上方倒入；按住试管左右拖动振荡；再按住试管拖到废液缸口上方倒掉。然后用「蒸馏水」瓶重复一遍。"
      ]
    },
    {
      id: "agno3",
      acts: ["agno3"],
      title: "加入硝酸银溶液",
      op: "用胶头滴管把硝酸银溶液滴入试管（约 20 滴 = 1 mL）。",
      pheno: "无色透明的硝酸银溶液在试管底部铺成薄薄一层。",
      prin: "AgNO₃ 提供 Ag⁺。它见光会分解，所以必须用棕色瓶避光保存。",
      done: function (s) { return s.agAdded && s.vAg >= s.P.vAgNO3 / 1000 - 1e-9; },
      hints: [
        "这一步还缺一个动作。",
        "试管里还没有硝酸银。",
        "银镜反应的银来自硝酸银。用棕色滴瓶里的胶头滴管，把 1 mL 2% 的 AgNO₃ 溶液滴进试管。",
        "按住「硝酸银」瓶口上的胶头滴管，拖到试管口正上方，按住不放，滴管会一滴一滴把溶液滴进试管。"
      ]
    },
    {
      id: "nh3",
      acts: ["nh3", "shake"],
      title: "滴加稀氨水至沉淀恰好溶解",
      op: "边振荡边逐滴加入稀氨水，直到最初产生的沉淀恰好溶解为止。",
      pheno: "滴入氨水后先出现棕黑色沉淀；继续滴加，沉淀逐渐溶解，溶液重新变澄清。",
      prin: "氨水先与 Ag⁺ 生成棕黑色 Ag₂O 沉淀，过量的氨水再把沉淀溶解成银氨络离子。终点是「沉淀恰好溶解」——再滴就过量了。",
      eq: "Ag<sub>2</sub>O + 4NH<sub>3</sub>·H<sub>2</sub>O → 2[Ag(NH<sub>3</sub>)<sub>2</sub>]OH + 3H<sub>2</sub>O",
      done: function (s) { return s.nh3Added && s.nComplex > 0 && s.precip <= 1e-12; },
      hints: [
        "这一步还缺动作。",
        "溶液里还有棕黑色沉淀，或者还没滴氨水。",
        "氨水要一滴一滴加：先出现棕黑色 Ag₂O 沉淀，继续滴加，沉淀溶解成银氨溶液。看到沉淀刚刚消失就停手——滴过头银镜会发暗。",
        "按住「稀氨水」瓶口上的胶头滴管，拖到试管口正上方按住，滴到棕色沉淀恰好消失就松手；中间可以按住试管左右拖动振荡。"
      ]
    },
    {
      id: "cho",
      acts: ["cho", "shake"],
      title: "加入乙醛并振荡",
      op: "用另一支滴管加入 3 滴乙醛，振荡试管使混合均匀。",
      pheno: "无色的银氨溶液与乙醛混合均匀，液体依然澄清。",
      prin: "乙醛是还原剂。振荡均匀后，银镜反应才能在整个管壁上同时开始。",
      eq: "CH<sub>3</sub>CHO + 2[Ag(NH<sub>3</sub>)<sub>2</sub>]OH <span class=\"ar\">—水浴加热→</span> CH<sub>3</sub>COONH<sub>4</sub> + 2Ag↓ + 3NH<sub>3</sub> + H<sub>2</sub>O",
      done: function (s) {
        return s.choAdded && s.vCHO >= s.P.vCHO * AF.Sim.DROP / 1000 - 1e-9 && s.shook;
      },
      hints: [
        "这一步还缺动作。",
        "乙醛还没加，或者加完没有振荡。",
        "银氨溶液配好之后加入少量乙醛（教材 3 滴），再振荡均匀。乙醛是还原剂，加太多反应太快，银镜会发黑。",
        "按住「乙醛」瓶口上的胶头滴管，拖到试管口正上方按住，滴完滴管里预装的 3 滴；然后按住试管左右拖动振荡。"
      ]
    },
    {
      id: "bath",
      acts: ["lamp", "bath"],
      title: "水浴加热",
      op: "点燃酒精灯把烧杯里的水烧成热水，再把试管夹进烧杯里（试管底部不碰杯底）。",
      pheno: "水浴升到热水温度（不沸腾），试管里的液体开始缓慢反应。",
      prin: "银镜反应需要温热。直接用火焰加热会让氨挥发、银氨溶液分解，所以只能用水浴。",
      done: function (s) { return s.inBath && s.lampOn && s.T >= 55; },
      hints: [
        "这一步还缺动作。",
        "酒精灯还没点，或者试管还没放进水浴。",
        "银镜反应要温热才快：点燃酒精灯把烧杯里的水烧到 60~80 ℃（不沸腾），再把试管夹进烧杯中央，让试管底部悬在热水里。",
        "取下灯帽，划火柴点燃酒精灯；等水温升到 55 ℃ 以上，按住试管拖到烧杯口上方，铁夹会把它夹住悬在水浴里。"
      ]
    },
    {
      id: "observe",
      acts: [],
      title: "观察银镜",
      op: "静置几分钟，不要振荡试管，观察试管内壁。",
      pheno: "试管内壁出现光亮的银镜。",
      prin: "乙醛把银氨络离子还原成银，银沉积在试管内壁；乙醛自己被氧化成醋酸铵。",
      eq: "CH<sub>3</sub>CHO + 2[Ag(NH<sub>3</sub>)<sub>2</sub>]OH <span class=\"ar\">—水浴加热→</span> CH<sub>3</sub>COONH<sub>4</sub> + 2Ag↓ + 3NH<sub>3</sub> + H<sub>2</sub>O",
      done: function (s) { return s.reactDone; },
      hints: [
        "继续观察，银镜还没长出来。",
        "水浴温度够不够？试管是不是静置不动？",
        "银镜反应需要几分钟。保持水浴 60~80 ℃（不沸腾），试管静置不要振荡，管壁上的银会一点点长成光亮的银镜。",
        "等反应完成：数据页里「银镜覆盖」会涨到 60% 以上。"
      ]
    },
    {
      id: "shut",
      acts: ["unbath", "lamp"],
      title: "结束实验",
      op: "把试管从水浴里取出来，再熄灭酒精灯。",
      pheno: "取出试管，银镜在灯光下很亮；水浴慢慢降温。",
      prin: "先取出试管再熄灯，避免试管在热水里继续受热。",
      done: function (s) { return s.reactDone && !s.inBath && !s.lampOn; },
      hints: [
        "实验还没结束。",
        "试管还在水浴里，或者酒精灯还亮着。",
        "先把试管从水浴里取出来（铁夹会松开），再把灯帽盖回酒精灯上熄灯。",
        "按住试管往上拖出来；再按住灯帽拖到酒精灯上盖灭。"
      ]
    },
    {
      id: "waste",
      acts: ["hcl"],
      title: "处理废液",
      op: "往废液缸里倒入稀盐酸，把残留的银氨溶液破坏掉。",
      pheno: "废液缸里的液体与稀盐酸混合。",
      prin: "银氨溶液久置会生成雷酸银、氮化银等易爆物质，必须加酸破坏后再处理。",
      done: function (s) { return s.wasteTreated; },
      hints: [
        "这一步还缺一个动作。",
        "废液缸里的银氨溶液还没有处理。",
        "银氨溶液不能直接倒掉：久置会生成极易爆炸的物质。往废液缸里加稀盐酸，把银氨络离子破坏掉。",
        "按住「稀盐酸」瓶，拖到废液缸口上方，把盐酸倒进去。"
      ]
    }
  ];

  var QUIZ = {
    q: "配制银氨溶液时，稀氨水要加到什么时候为止？",
    options: [
      { k: "A", text: "加到溶液呈碱性即可", ok: false },
      { k: "B", text: "加到最初产生的沉淀恰好溶解为止", ok: true },
      { k: "C", text: "沉淀完全溶解后再多滴几滴，保证氨水过量", ok: false }
    ]
  };

  var ERR = {
    NO_WASH: {
      title: "试管没有洗净",
      step: 1,
      varName: "试管洁净度",
      effect: "银镜长不成，只有黑色银粉",
      cause: "银镜是银在试管内壁上长出来的薄膜。管壁上有油污、灰尘或残留的碱液时，银的晶核长不上去，银只能在溶液里聚成黑色银粉。",
      hint: "先用稀 NaOH 溶液润洗并倒掉，再用蒸馏水冲洗并倒掉，两遍做完试管才算洗净。"
    },
    NO_AGNO3: {
      title: "缺少硝酸银",
      step: 2,
      varName: "反应物",
      effect: "没有银可还原",
      cause: "银镜反应的银来自硝酸银。试管里没有 Ag⁺，后面加氨水、加乙醛都不会有任何现象。",
      hint: "先用棕色滴瓶里的胶头滴管把硝酸银溶液滴进试管。"
    },
    PRECIP_LEFT: {
      title: "沉淀没有溶解完",
      step: 3,
      varName: "氨水用量",
      effect: "银镜反应不完全",
      cause: "氨水不足时，Ag⁺ 没有全部变成银氨络离子，棕黑色 Ag₂O 沉淀留在试管里。乙醛还原不了沉淀里的银。",
      hint: "继续滴加稀氨水，直到棕黑色沉淀恰好溶解。"
    },
    NH3_OVER: {
      title: "氨水过量",
      step: 3,
      varName: "氨水用量",
      effect: "银镜发暗",
      cause: "氨水超过「沉淀恰好溶解」的终点后，银氨溶液被稀释、碱性过强，银镜反应变慢，管壁上的银膜发暗、不亮。",
      hint: "滴到棕黑色沉淀刚刚消失就停手，不要再多滴。"
    },
    NO_CHO: {
      title: "缺少乙醛",
      step: 4,
      varName: "反应物",
      effect: "没有还原剂，银镜不出现",
      cause: "乙醛是还原剂。没有乙醛，银氨络离子不会被还原成银，水浴加热再久也没有银镜。",
      hint: "用乙醛滴瓶上的胶头滴管加 3 滴乙醛，再振荡均匀。"
    },
    CHO_OVER: {
      title: "乙醛过量",
      step: 4,
      varName: "乙醛用量",
      effect: "银镜发黑、出现银粉",
      cause: "乙醛过多时反应太快，生成的银来不及沉积到管壁上，在溶液里聚成黑色银粉。",
      hint: "乙醛只加 3 滴。"
    },
    DIRECT_HEAT: {
      title: "用火焰直接加热试管",
      step: 5,
      varName: "加热方式",
      effect: "银氨溶液分解，银镜做不成",
      cause: "直接用酒精灯烧试管，温度过高，氨挥发、银氨络离子分解，析出的是黑色银粉而不是银镜。",
      hint: "银镜反应只能水浴加热：把试管夹在盛热水的烧杯里。"
    },
    SHAKE_IN_BATH: {
      title: "加热时振荡了试管",
      step: 6,
      varName: "振荡",
      effect: "银镜被晃散",
      cause: "加热过程中振荡试管，会把已经沉积的银膜晃散，新生成的银也贴不住管壁，结果是黑色银粉。",
      hint: "把试管放进水浴后要静置，不要再振荡。"
    },
    OVERHEAT: {
      title: "水浴温度过高",
      step: 5,
      varName: "水浴温度",
      effect: "银镜发黑",
      cause: "水浴接近沸腾时试管内温度过高，银膜生长过快、附着不牢，变成黑色银粉。",
      hint: "把酒精灯火力调到 1.0× 左右，让水浴保持在 60~80 ℃（不沸腾）。"
    },
    ALKALI_HIT: {
      title: "碱液倒进了硝酸银",
      step: 2,
      varName: "反应物",
      effect: "Ag⁺ 全部变成 Ag₂O 沉淀",
      cause: "碱液与 Ag⁺ 反应生成棕黑色 Ag₂O 沉淀：2AgNO₃ + 2NaOH → Ag₂O↓ + 2NaNO₃ + H₂O。沉淀里的银不能被乙醛还原成银镜。",
      hint: "洗涤试管要在加硝酸银之前做完。"
    },
    ACID_HIT: {
      title: "盐酸倒进了银氨溶液",
      step: 4,
      varName: "反应物",
      effect: "银氨溶液被破坏",
      cause: "盐酸把银氨络离子破坏掉，生成白色 AgCl 沉淀：HCl + [Ag(NH₃)₂]OH → AgCl↓ + 2NH₃ + H₂O。银镜做不成。",
      hint: "稀盐酸是用来处理废液的，不能倒进试管。"
    },
    WRONG_CONTAINER: {
      title: "试剂倒进了错误的容器",
      step: 1,
      varName: "试剂位置",
      effect: "药品浪费，实验做不成",
      cause: "药品倒进废液缸就拿不回来了。实验用的试剂必须加进试管里。",
      hint: "把试剂加进试管，不是废液缸。"
    },
    NOTHING_TO_DUMP: {
      title: "试管是空的",
      step: 1,
      varName: "试管内液体",
      effect: "没有可倒的液体",
      cause: "试管里没有液体，倒的动作没有意义。",
      hint: "先往试管里倒入洗液，再倒掉。"
    },
    NOTHING_TO_SHAKE: {
      title: "试管是空的",
      step: 1,
      varName: "试管内液体",
      effect: "振荡没有意义",
      cause: "试管里没有液体，振荡不会改变任何状态。",
      hint: "先往试管里加液体，再振荡。"
    },
    NOT_IN_BATH: {
      title: "试管不在水浴里",
      step: 7,
      varName: "试管位置",
      effect: "没有可取出的试管",
      cause: "试管已经不在水浴里了。",
      hint: "这一步不用再取试管。"
    },
    REPEAT_ADD: {
      title: "重复加料",
      step: 2,
      varName: "药品用量",
      effect: "药品过量",
      cause: "这一步的药品已经加过了，再加一次会让药品过量。",
      hint: "这一步的药品已经加过了。"
    },
    OUT_OF_ORDER: {
      title: "步骤顺序不对",
      step: 1,
      varName: "实验顺序",
      effect: "现象出不来",
      cause: "实验必须按顺序做：先洗净试管，再配银氨溶液，再加乙醛，最后水浴加热。跳步会让现象出不来。",
      hint: "这一步还没轮到，先把当前步骤做完。"
    },
    NO_WASTE: {
      title: "废液没有处理",
      step: 8,
      varName: "废液",
      effect: "有爆炸风险",
      cause: "银氨溶液久置会生成雷酸银、氮化银等极易爆炸的物质，实验结束后必须加稀盐酸破坏掉。",
      hint: "往废液缸里倒稀盐酸，把残留的银氨溶液破坏掉。"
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
    desc: "把烧杯放到石棉网上，酒精灯推进铁圈下面，试管插进试管架，三支胶头滴管各自插回自己的滴瓶。",
    done: function () { return !AF.Assembly || AF.Assembly.isComplete(); },
    hints: [
      "装置还没装完。",
      "台面上还摆着零件。",
      "先把烧杯放到石棉网上、酒精灯推进铁圈下面，再把试管插进试管架，最后把三支滴管插回各自的滴瓶。",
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

    // 这一步还没轮到的动作直接拦下：后面的操作依赖前面的结果
    if (allowedActs().indexOf(action) < 0) bad = "OUT_OF_ORDER";
    else if (action === "wash") {
      if (sim.naohWashed) bad = "REPEAT_ADD";
    } else if (action === "rinse") {
      if (sim.rinsed) bad = "REPEAT_ADD";
    } else if (action === "dump") {
      if (sim.vTube <= 1e-9) bad = "NOTHING_TO_DUMP";
    } else if (action === "shake") {
      if (sim.vTube <= 1e-9) bad = "NOTHING_TO_SHAKE";
    } else if (action === "agno3") {
      if (sim.agAdded && sim.vAg >= sim.P.vAgNO3 / 1000 - 1e-9) bad = "REPEAT_ADD";
      else if (sim.clean < 2) bad = "NO_WASH";
      else if (sim.vTube > 1e-9) bad = "REPEAT_ADD";
    } else if (action === "nh3") {
      if (!sim.agAdded) bad = "NO_AGNO3";
      else if (sim.precip <= 1e-12 && sim.nComplex > 0) bad = "REPEAT_ADD";
    } else if (action === "cho") {
      if (!sim.agAdded) bad = "NO_AGNO3";
      else if (sim.precip > 1e-12) bad = "PRECIP_LEFT";
      else if (sim.choAdded && sim.vCHO >= sim.P.vCHO * AF.Sim.DROP / 1000 - 1e-9) bad = "REPEAT_ADD";
    } else if (action === "bath") {
      if (!sim.choAdded) bad = "NO_CHO";
    } else if (action === "unbath") {
      if (!sim.inBath) bad = "NOT_IN_BATH";
    } else if (action === "hcl") {
      if (sim.wasteTreated) bad = "REPEAT_ADD";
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

  // 环境事件（例如氨水过量、加热时振荡）：不进守卫，只记账
  M.event = function (code, action) {
    var e = ERR[code];
    if (!e) return;
    st.errors++;
    st.log.push({
      seq: ++st.seq, t: (performance.now() - st.t0) / 1000,
      action: action || M.lastAction || "x", ok: false, code: code, title: e.title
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
        body =
          '<p class="mq">' + QUIZ.q + "</p>" +
          QUIZ.options.map(function (o) {
            return '<button class="mopt" data-k="' + o.k + '">' +
              "<b>" + o.k + "</b>" + o.text + "</button>";
          }).join("");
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
          ? "先把装置搭好——烧杯放到石棉网上，酒精灯推进铁圈下面，试管插进试管架，三支滴管插回各自的滴瓶；再洗净试管、配制银氨溶液、加乙醛、水浴加热，让试管内壁长出光亮的银镜。"
          : "洗净试管，配制银氨溶液（硝酸银 + 稀氨水滴至沉淀恰好溶解），加入 3 滴乙醛，水浴加热，让试管内壁长出光亮的银镜；最后取出试管、熄灭酒精灯、处理废液。") +
        "</p></div>" +
        '<div class="st-sec"><b>提示</b><p>右侧面板可以调参数：把硝酸银调稀、把氨水滴过头、把乙醛加到 8 滴、把火力开到 1.8×，看看会发生什么。</p></div>' +
        '<p class="mnote">系统不会提示对错。做完后提交，由系统核验结果与过程。</p>' +
        '<div class="mfoot"><button class="mbtn primary" id="msubmit">提交核验</button></div>' +
        "</div>";
      var sb = $("msubmit");
      if (sb) sb.addEventListener("click", function () { M.submit(); });
    }
  }
  var renderCard = renderRail;

  function answer(k, btn) {
    var opt = null;
    QUIZ.options.forEach(function (o) { if (o.k === k) opt = o; });
    if (!opt) return;
    if (!opt.ok) {
      st.errors++;
      st.log.push({ seq: ++st.seq, t: (performance.now() - st.t0) / 1000, action: "answer", ok: false, code: "WRONG_ANSWER" });
      btn.classList.add("wrong");
      flashHint("再想想：氨水先沉淀 Ag⁺，再把沉淀溶解成银氨络离子。终点是「沉淀恰好溶解」。", true);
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

    if (sim.agAdded && sim.clean < 2) add(ERR.NO_WASH);
    if (!sim.agAdded) add(ERR.NO_AGNO3);
    if (sim.agAdded && sim.nh3Added && sim.precip > 1e-12) add(ERR.PRECIP_LEFT);
    if (sim.agAdded && sim.nh3Added && sim.precip <= 1e-12 && sim.nh3Over() > 0.2) add(ERR.NH3_OVER);
    if (!sim.choAdded) add(ERR.NO_CHO);
    if (sim.choOver() > 0.2) add(ERR.CHO_OVER);
    if (sim.directHeat || sim.decomposed > 0.3) add(ERR.DIRECT_HEAT);
    if (sim.shakeHeat > 0.2) add(ERR.SHAKE_IN_BATH);
    if (sim.overheat > 0.3) add(ERR.OVERHEAT);
    if (sim.alkaliHit) add(ERR.ALKALI_HIT);
    if (sim.acidHit) add(ERR.ACID_HIT);
    if (!sim.wasteTreated) add(ERR.NO_WASTE);
    st.log.forEach(function (e) {
      if (e.code === "REPEAT_ADD") add(ERR.REPEAT_ADD);
      if (e.code === "WRONG_CONTAINER") add(ERR.WRONG_CONTAINER);
      if (e.code === "OUT_OF_ORDER") add(ERR.OUT_OF_ORDER);
    });

    var resultOk = sim.mirrorOk();

    // 风险：银氨溶液没处理 / 直接加热 / 沉淀残留
    var risks = [];
    if (!sim.wasteTreated) risks.push("废液缸里的银氨溶液没有加酸破坏，久置可能生成易爆物质。");
    if (sim.directHeat) risks.push("用火焰直接加热试管，氨挥发、银氨溶液分解。");
    if (sim.precip > 1e-12 && sim.agAdded) risks.push("试管里还有没溶解的银盐沉淀。");
    if (!sim.reacted) risks.push("没有真正发生过银镜反应。");

    var score = 100 - st.errors * 10 - st.hintsUsed * 5;
    score = Math.max(0, Math.min(100, score));

    return {
      resultOk: resultOk, issues: issues, risks: risks,
      mirror: sim.mirror, quality: sim.mirrorQ, reacted: sim.reacted,
      precip: sim.precipK, waste: sim.wasteTreated,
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
    h += '<li class="' + (r.resultOk ? "ok" : "bad") + '"><b>银镜</b>' +
      (hide ? "" :
      (r.resultOk
        ? "试管内壁出现光亮的银镜（覆盖 " + Math.round(r.mirror * 100) + "%）"
        : "没有形成光亮的银镜（覆盖 " + Math.round(r.mirror * 100) + "%，质量 " +
          Math.round(r.quality * 100) + "%）")) + "</li>";
    h += '<li class="' + (r.precip < 0.02 ? "ok" : "bad") + '"><b>银氨溶液</b>' +
      (hide ? "" :
      (r.precip < 0.02 ? "沉淀已完全溶解，银氨溶液配制正确"
        : "还有 " + Math.round(r.precip * 100) + "% 的银以沉淀形式留在试管里")) + "</li>";
    h += '<li class="' + (r.issues.length ? "bad" : "ok") + '"><b>过程核验</b>' +
      (hide ? "" :
      (r.issues.length ? "发现 " + r.issues.length + " 处问题"
        : (r.log.length ? "关键步骤顺序正确" : "未检测到操作"))) + "</li>";
    h += '<li class="' + (r.risks.length ? "bad" : "ok") + '"><b>风险核验</b>' +
      (hide ? "" : (r.risks.length ? r.risks.join(" ") : "未发现危险操作，废液已加酸处理")) + "</li>";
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
      wash: "倒入稀 NaOH", rinse: "倒入蒸馏水", dump: "倒掉", shake: "振荡试管",
      agno3: "滴加硝酸银", nh3: "滴加稀氨水", cho: "滴加乙醛", lamp: "酒精灯",
      bath: "放入水浴", unbath: "取出试管", hcl: "处理废液", answer: "作答",
      place: "摆放器材", x: "操作"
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
    st.answered = false; st.log = []; st.seq = 0; st.finished = false;
    st.t0 = performance.now();
    dom.review.classList.remove("on");
    renderCard();
  };

  M.stepCount = function () { return STEPS.length; };
  M.currentStepId = function () { var s = currentStep(); return s ? s.id : null; };
  M.stepIndex = function () { return st ? st.step : 0; };
  // 自验用：当前步骤、每一步的判定结果、最近的操作日志
  M.debug = function () {
    var sim = AF.app.sim;
    return {
      mode: st.mode, step: st.step, finished: st.finished, errors: st.errors,
      steps: STEPS.map(function (s, i) {
        var d = false;
        try { d = s.done ? !!s.done(sim) : false; } catch (e) { d = "ERR:" + e.message; }
        return (i === st.step ? ">" : "") + i + ":" + s.id + "=" + d;
      }),
      log: st.log.slice(-10).map(function (e) {
        return e.action + (e.ok ? "" : "!" + (e.code || "")) + "@" + e.t.toFixed(1);
      })
    };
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
    dom.review.classList.remove("on");
    renderCard();
  };

  AF.Modes = M;
})(window.AF);
