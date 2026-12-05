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
      id: "leak",
      acts: ["leak", "lamp"],
      title: "检查装置气密性",
      op: "关闭分液漏斗活塞，微热圆底烧瓶，观察尾气端；再停止加热。",
      pheno: "微热时，倒扣漏斗边缘冒出一串气泡；停止加热后，NaOH 溶液升进漏斗颈，形成一段液柱。",
      prin: "装置密闭时，瓶内气体受热膨胀只能从最后的出口排出；冷却收缩则把液体吸进漏斗颈。",
      done: function (s) { return s.leakChecked; },
      hints: [
        "这一步还缺一个动作。",
        "整套装置必须先证明不漏气，才能装药品。",
        "关闭分液漏斗活塞后微热烧瓶：瓶内气体受热膨胀，如果装置密闭，多余的气体只能从最后的倒扣漏斗边缘冒出来；停止加热后气体收缩，NaOH 溶液会被压进漏斗颈形成液柱。",
        "关好活塞，取下灯帽，划火柴点燃酒精灯微热烧瓶，再把灯帽盖回去熄灯。忘了可以按底部按钮看一遍演示。"
      ]
    },
    {
      id: "mno2",
      acts: ["mno2"],
      title: "加入二氧化锰",
      op: "用药匙把二氧化锰粉末加进圆底烧瓶。",
      pheno: "黑色粉末落在瓶底，瓶里仍然是空气。",
      prin: "MnO₂ 作氧化剂，把浓盐酸里的 Cl⁻ 氧化成 Cl₂。",
      done: function (s) { return s.mno2Added; },
      hints: [
        "这一步还缺一个动作。",
        "烧瓶里还只有空气。",
        "反应物有两个：二氧化锰（氧化剂）和浓盐酸。先把二氧化锰粉末加进烧瓶。",
        "按住二氧化锰试剂瓶，拖到烧瓶口上方把粉末倒进去。瓶口被塞子堵着时，先按住双孔塞往上提。"
      ]
    },
    {
      id: "hcl",
      acts: ["hcl", "cock"],
      title: "加入浓盐酸并打开活塞",
      op: "把浓盐酸倒进分液漏斗，再打开活塞，让浓盐酸逐滴落到二氧化锰上。",
      pheno: "浓盐酸逐滴落下，瓶内液面缓慢上升；常温下几乎看不到气泡。",
      prin: "用分液漏斗控制加酸速率，反应才能平稳。常温下 MnO₂ 与浓盐酸反应极慢。",
      done: function (s) { return s.hclAdded && s.cockOpen; },
      hints: [
        "这一步还缺一个动作。",
        "分液漏斗是空的，或者活塞还关着。",
        "浓盐酸必须先倒进分液漏斗，再打开活塞滴加——这样才能控制反应速率。常温下反应很慢，所以此时还不会大量产气。",
        "按住浓盐酸试剂瓶，拖到分液漏斗口上方把酸倒进去；再按住分液漏斗的活塞手柄向右拖开。"
      ]
    },
    {
      id: "heat",
      acts: ["lamp"],
      title: "点燃酒精灯加热",
      op: "点燃酒精灯，用外焰加热石棉网。",
      pheno: "烧瓶里出现气泡，黄绿色气体沿导管进入洗气瓶。",
      prin: "加热提供反应所需的能量，MnO₂ 才能把 Cl⁻ 氧化成 Cl₂。",
      eq: "MnO<sub>2</sub> + 4HCl(浓) —Δ→ MnCl<sub>2</sub> + Cl<sub>2</sub>↑ + 2H<sub>2</sub>O",
      done: function (s) { return s.lampOn && s.rate > 0; },
      hints: [
        "这一步还缺一个动作。",
        "浓盐酸已经滴下去了，但反应几乎不发生。",
        "MnO₂ + 4HCl(浓) 需要加热。常温下反应极慢，加热到 60 ℃ 以上才有明显的氯气产生。",
        "取下灯帽，划火柴凑到灯芯上点燃酒精灯，用外焰加热石棉网。"
      ]
    },
    {
      id: "wash",
      acts: [],
      title: "除杂与干燥",
      op: "观察两个洗气瓶：洗气瓶①装饱和食盐水，洗气瓶②装浓硫酸。",
      pheno: "两个洗气瓶的长导管末端都有连续气泡；经过浓硫酸后气体不再带水汽。",
      prin: "HCl 极易溶于水，而 Cl₂ 在饱和食盐水中溶解度很小，所以用饱和食盐水除 HCl；浓硫酸吸水，用来干燥。除杂必须在干燥之前，否则刚干燥的氯气又会被水汽打湿。",
      done: function (s) { return s.flow > 0 && s.washPass > 1e-5; },
      hints: [
        "继续观察，气路还没有走通。",
        "看洗气瓶①的长导管末端，应该有气泡连续冒出。",
        "生成的氯气中混有 HCl 和水蒸气。先用饱和食盐水除 HCl，再用浓硫酸干燥。",
        "等两个洗气瓶里都有连续气泡，说明气路已经连通。"
      ]
    },
    {
      id: "collect",
      acts: ["test"],
      title: "收集并验满",
      op: "观察集气瓶；充满后把湿润的淀粉-KI 试纸放到短导管出口。",
      pheno: "黄绿色气体从瓶底向上充满集气瓶；出口处的试纸变蓝。",
      prin: "Cl₂ 密度约为空气的 2.5 倍，用向上排空气法：长导管进、短导管出。瓶内充满后氯气从短管逸出，把 I⁻ 氧化成 I₂，碘遇淀粉变蓝。",
      eq: "Cl<sub>2</sub> + 2KI → 2KCl + I<sub>2</sub>",
      done: function (s) { return s.collectFill >= 0.98 && s.fullTest > 0.5; },
      hints: [
        "集气瓶里还没有充满氯气。",
        "看集气瓶后面的白纸：黄绿色气体应该从瓶底一直升到瓶塞。",
        "氯气密度比空气大，用向上排空气法收集。充满后氯气从短导管逸出，此时出口处的湿润淀粉-KI 试纸会变蓝。",
        "等集气瓶充满后，按住表面皿上的淀粉-KI 试纸，拖到集气瓶短导管出口处按住不放。"
      ]
    },
    {
      id: "verify",
      acts: [],
      title: "验证氯气的性质",
      op: "观察性质验证瓶里的两条布条和两条试纸。",
      pheno: "干燥布条不褪色，湿润布条褪色；湿润淀粉-KI 试纸变蓝；湿润蓝色石蕊试纸先变红，然后褪色。",
      prin: "起漂白作用的不是 Cl₂ 本身，而是 Cl₂ 与水反应生成的 HClO。HClO 有强氧化性；HCl 使石蕊变红，HClO 再把它漂白。",
      eq: "Cl<sub>2</sub> + H<sub>2</sub>O ⇌ HCl + HClO",
      done: function (s) { return s.wetBleach > 0.9 && s.dryBleach < 0.05 && s.kiBlue > 0.8; },
      hints: [
        "继续观察，性质验证瓶里的现象还没出来。",
        "氯气要先把集气瓶充满，才会进入后面的性质验证瓶。",
        "干燥氯气没有漂白性，干燥布条不褪色；氯气溶于水生成 HCl 和 HClO，HClO 有强漂白性，所以湿润布条褪色。",
        "等性质验证瓶里充满氯气，四条试纸和布条的现象都会出现。"
      ]
    },
    {
      id: "na",
      acts: ["na"],
      title: "钠在氯气中燃烧",
      op: "取下钠瓶的玻璃片，把燃烧匙里的钠在瓶口点燃，伸入盛满氯气的瓶中。（后排的瓶子里是预先收集满的氯气）",
      pheno: "钠剧烈燃烧，发出黄色火焰，产生大量白烟，瓶内的黄绿色逐渐变浅。",
      prin: "钠是活泼金属，在氯气中直接化合生成氯化钠；白烟是 NaCl 固体小颗粒。",
      eq: "2Na + Cl<sub>2</sub> —Δ→ 2NaCl",
      done: function (s) { return s.r2.na.done; },
      hints: [
        "这一步还缺一个动作。",
        "钠瓶的玻璃片还没取下来，燃烧匙也还没点燃。",
        "钠在氯气中燃烧需要先在瓶口点燃，再伸入瓶中。钠保存在煤油里，取出后要吸干煤油。",
        "按住钠瓶口的玻璃片往下拖开；划着火柴点燃燃烧匙里的钠，再按住燃烧匙往下拖进瓶里。"
      ]
    },
    {
      id: "cu",
      acts: ["cu"],
      title: "铜丝在氯气中燃烧",
      op: "把铜丝在瓶口点燃，伸入盛满氯气的瓶中；反应结束后加少量水。",
      pheno: "铜丝剧烈燃烧，产生棕黄色的烟；加水后固体溶解，溶液呈蓝绿色。",
      prin: "氯气把铜氧化成 +2 价，生成 CuCl₂；Cu²⁺ 在水溶液里呈蓝绿色。",
      eq: "Cu + Cl<sub>2</sub> —Δ→ CuCl<sub>2</sub>",
      done: function (s) { return s.r2.cu.done; },
      hints: [
        "这一步还缺一个动作。",
        "铜丝还没点燃，或者反应后还没加水。",
        "铜丝在氯气中燃烧生成棕黄色的 CuCl₂ 固体小颗粒；加少量水后溶解，溶液呈蓝绿色。",
        "按住铜瓶口的玻璃片往下拖开；划着火柴点燃铜丝，再把燃烧匙往下拖进瓶里。反应结束后按住烧杯里的滴管往上拖到瓶口，挤几滴水。"
      ]
    },
    {
      id: "fe",
      acts: ["fe"],
      title: "铁丝在氯气中燃烧",
      op: "把铁丝在瓶口点燃，伸入盛满氯气的瓶中；反应结束后加少量水。",
      pheno: "铁丝剧烈燃烧，产生棕褐色的烟；加水后溶液呈棕黄色。",
      prin: "氯气氧化性强，把变价金属铁直接氧化到 +3 价，产物是 FeCl₃ 而不是 FeCl₂；Fe³⁺ 在水溶液里呈棕黄色。",
      eq: "2Fe + 3Cl<sub>2</sub> —Δ→ 2FeCl<sub>3</sub>",
      done: function (s) { return s.r2.fe.done; },
      hints: [
        "这一步还缺一个动作。",
        "铁丝还没点燃，或者反应后还没加水。",
        "铁丝在氯气中燃烧生成棕褐色的 FeCl₃；氯气把铁氧化到最高价态，所以不会停在 FeCl₂。",
        "按住铁瓶口的玻璃片往下拖开；划着火柴点燃铁丝，再把燃烧匙往下拖进瓶里。反应结束后按住烧杯里的滴管往上拖到瓶口，挤几滴水。"
      ]
    },
    {
      id: "h2purge",
      acts: ["h2"],
      title: "通入氢气排尽空气",
      op: "从氢气发生装置向盛满氯气的瓶中通入氢气，先把瓶里的空气排尽。",
      pheno: "导管口有气泡冒出，瓶内的黄绿色被逐渐冲淡。",
      prin: "氢气和空气混合后点燃会爆炸，所以必须先通氢气把空气排尽，再点燃。",
      done: function (s) { return s.r2.h2.stage >= 1 && s.r2.h2.purge >= 1; },
      hints: [
        "这一步还缺一个动作。",
        "瓶里还有空气，现在点燃会爆炸。",
        "先通入氢气把瓶里的空气排尽，等导管口出来的气体比较纯了再点燃。",
        "按住导气管上的止水夹向右拖开，让氢气通进瓶里，把空气排尽。"
      ]
    },
    {
      id: "h2ignite",
      acts: ["h2"],
      title: "点燃氢气",
      op: "空气排尽后点燃氢气，把导管口伸入氯气中。",
      pheno: "氢气在氯气中安静燃烧，发出苍白色火焰，瓶口出现白雾。",
      prin: "生成的 HCl 遇空气中的水汽形成盐酸小液滴，就是瓶口的白雾。",
      eq: "H<sub>2</sub> + Cl<sub>2</sub> —点燃→ 2HCl",
      done: function (s) { return s.r2.h2.done; },
      hints: [
        "这一步还缺一个动作。",
        "氢气已经通了，但还没有点燃。",
        "空气排尽后点燃氢气，氢气在氯气中安静燃烧，瓶口出现白雾。",
        "空气排尽后，划着火柴凑到氢气瓶的瓶口，点燃氢气。"
      ]
    },
    {
      id: "ag",
      acts: ["ag"],
      title: "氯离子检验",
      op: "用滴管向盛有 NaCl 溶液的试管里滴入 AgNO₃ 溶液。",
      pheno: "滴入处立即出现白色凝乳状沉淀，沉淀不溶于稀硝酸。",
      prin: "Ag⁺ 与 Cl⁻ 结合生成难溶的 AgCl。检验前先加稀硝酸酸化，排除 CO₃²⁻、SO₃²⁻ 的干扰。",
      eq: "AgNO<sub>3</sub> + NaCl → AgCl↓ + NaNO<sub>3</sub>",
      done: function (s) { return s.r2.ag.done; },
      hints: [
        "这一步还缺一个动作。",
        "滴管还没有移到试管上方。",
        "向 NaCl 溶液里滴加 AgNO₃，会生成不溶于稀硝酸的白色 AgCl 沉淀。",
        "按住试管架上插着的滴管往上拖，移到 NaCl 试管正上方，挤几滴 AgNO₃ 溶液。"
      ]
    },
    {
      id: "shut",
      acts: ["lamp", "cock"],
      title: "结束实验",
      op: "先熄灭酒精灯，等装置冷却后再关闭分液漏斗活塞。",
      pheno: "气泡逐渐停止，装置慢慢冷却。",
      prin: "先熄灯冷却再关活塞，装置内气体收缩时不会把吸收液倒吸进前面的瓶子。",
      done: function (s) { return s.reacted && !s.lampOn && !s.cockOpen; },
      hints: [
        "实验还没有结束。",
        "先熄灭酒精灯，再关活塞。",
        "结束时的顺序是：先熄灭酒精灯，让装置冷却，再关闭分液漏斗活塞。如果先关活塞，瓶内气体冷却收缩，液体会沿导管倒吸。",
        "把灯帽盖回酒精灯上熄灯，等装置冷却后再把活塞手柄往回拖关上。"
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
      hint: "先检查气密性，再装药品：关好活塞，点燃酒精灯微热烧瓶，再熄灯。"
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
      step: 14,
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
    },
    OUT_OF_ORDER: {
      title: "步骤顺序不对",
      step: 1,
      varName: "实验顺序",
      effect: "现象出不来",
      cause: "实验必须按顺序做：后面的装置依赖前面的结果，跳步会让现象出不来，甚至出现危险（例如空气没排尽就点燃氢气）。",
      hint: "这一步还没轮到，先把当前步骤做完。"
    },
    H2_NOT_PURGED: {
      title: "空气还没排尽",
      step: 11,
      varName: "氢气纯度",
      effect: "爆炸",
      cause: "氢气和空气混合后点燃会爆炸，必须先通氢气把瓶里的空气排尽，再点燃。",
      hint: "先通入氢气排尽空气，再点燃。"
    },
    MNO2_IN_SEP: {
      title: "二氧化锰加进了分液漏斗",
      step: 2,
      varName: "反应物位置",
      effect: "产不出氯气",
      cause: "二氧化锰应该加在圆底烧瓶里。倒进分液漏斗后，烧瓶里没有反应物，加盐酸、加热也产不出氯气；盐酸和二氧化锰在漏斗里相遇，常温下缓慢反应，氯气从漏斗口逸出到空气中。",
      hint: "二氧化锰要加在圆底烧瓶里。"
    },
    HCL_IN_FLASK: {
      title: "浓盐酸直接倒进了烧瓶",
      step: 3,
      varName: "滴加控制",
      effect: "反应失控",
      cause: "浓盐酸应该加在分液漏斗里，靠活塞控制滴加。直接倒进烧瓶后，反应一旦开始就停不下来，产气会很快。",
      hint: "浓盐酸要加在分液漏斗里，用活塞控制滴加。"
    },
    AIR_BURN: {
      title: "钠在空气中燃烧",
      step: 8,
      varName: "氯气",
      effect: "没有白烟",
      cause: "玻璃片还盖着时点燃，钠碰不到氯气，只能在空气里燃烧，生成过氧化钠，没有氯化钠白烟。",
      hint: "先取下瓶口的玻璃片，让钠在氯气里燃烧。"
    },
    NO_IGNITE: {
      title: "铜丝 / 铁丝在空气里点不着",
      step: 9,
      varName: "氯气",
      effect: "点不着",
      cause: "铜丝和铁丝在空气里点不着，只有在氯气里才能燃烧。玻璃片还盖着时，燃烧匙碰不到氯气。",
      hint: "先取下瓶口的玻璃片，再在氯气里点燃。"
    },
    H2_BLAST: {
      title: "氢气爆炸",
      step: 12,
      varName: "氢气纯度",
      effect: "爆炸",
      cause: "瓶里的空气还没排尽就点燃，氢气和空气的混合物爆炸。爆炸后瓶内气体重新混合，必须重新通氢把空气排尽。",
      hint: "先通氢气把空气排尽，再点燃。"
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

    // 这一步还没轮到的动作直接拦下：后面的装置依赖前面的结果
    if (allowedActs().indexOf(action) < 0) bad = "OUT_OF_ORDER";
    else if (action === "leak" && sim.leakChecked) bad = "REPEAT_ADD";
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
    } else if (action === "na" || action === "cu" || action === "fe" || action === "ag") {
      if (sim.r2[action].stage !== 0) bad = "REPEAT_ADD";
    } else if (action === "h2") {
      var hs = sim.r2.h2;
      if (hs.stage >= 2) bad = "REPEAT_ADD";
      else if (hs.stage === 1 && hs.purge < 1) bad = "H2_NOT_PURGED";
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
          ? "先把装置搭好——烧瓶垫上石棉网，塞上双孔塞，插上分液漏斗和导气管，摆好洗气瓶、集气瓶、性质验证瓶和尾气吸收装置；再制取并收集氯气，验证它的性质，最后按正确顺序结束。"
          : "制取并收集一瓶氯气，验证干燥与湿润条件下漂白性的差异、氯气的氧化性和氯水的酸性；再做金属在氯气中燃烧、氢气在氯气中燃烧和氯离子检验；最后按正确顺序结束实验。") +
        "</p></div>" +
        '<div class="st-sec"><b>提示</b><p>右侧面板可以调参数：把盐酸调稀、把尾气吸收去掉、把漏斗换成导管，看看会发生什么。</p></div>' +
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
    // 做错的操作：仿真照常算，核验时如实报出来
    if (sim.mno2InSep > 1e-9) add(ERR.MNO2_IN_SEP);
    if (sim.hclInFlask) add(ERR.HCL_IN_FLASK);
    if (sim.h2Blasts > 0) add(ERR.H2_BLAST);
    if (sim.airBurn.na) add(ERR.AIR_BURN);
    if (sim.airBurn.cu || sim.airBurn.fe) add(ERR.NO_IGNITE);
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
    if (sim.sepGas > 1e-6) risks.push("分液漏斗里的二氧化锰与浓盐酸反应，氯气从漏斗口逸出到空气中。");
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
    st.step = 0; st.view = 0; st.hint = 0; st.hintsUsed = 0; st.errors = 0;
    st.answered = false; st.log = []; st.seq = 0; st.finished = false;
    st.t0 = performance.now();
    dom.review.classList.remove("on");
    renderCard();
  };

  M.stepCount = function () { return STEPS.length; };
  M.currentStepId = function () { var s = currentStep(); return s ? s.id : null; };
  M.stepIndex = function () { return st ? st.step : 0; };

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
  M.stepCount = function () { return STEPS.length; };

  AF.Modes = M;
})(window.AF);
