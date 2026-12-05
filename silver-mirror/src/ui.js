/* ui.js — 数据面板、状态条、器材说明卡 */
window.AF = window.AF || {};
(function (AF) {
  "use strict";

  /* 三点式说明：① 名称 ② 在本实验中的作用 ③ 注意事项 */
  var INFO = {
    stand: {
      name: "铁架台",
      spec: "铸铁底座 22×14 cm · 镀铬立杆 42 cm · 铁圈 + 铁夹",
      role: [
        "铁圈上垫石棉网，石棉网上放烧杯，酒精灯从下方加热水浴。",
        "铁夹夹住试管上端，把试管悬在热水里（试管底部不碰杯底）。",
        "整套水浴装置的重心落在底座上，加热时稳定。"
      ],
      warn: [
        "铁圈高度要调好，使酒精灯外焰正好烧到石棉网。",
        "夹持玻璃必须垫橡胶衬垫，不能直接用铁夹夹紧。",
        "铁夹夹试管要夹在试管上端，不能夹在液面以下。"
      ]
    },
    beaker: {
      name: "烧杯（水浴）",
      spec: "500 mL · 硼硅玻璃 3.3 · 盛 250 mL 水",
      role: [
        "盛热水做水浴：把试管悬在热水里，均匀、缓慢地升温到 60~80 ℃（不沸腾）。",
        "水浴能让试管受热均匀，不会局部过热。",
        "烧杯口径大，试管可以竖直悬在中央。"
      ],
      warn: [
        "烧杯里的水不要烧沸：沸腾时水会溅进试管，银镜会发黑。",
        "试管底部不能碰杯底，否则受热不均。",
        "烧杯外壁有水珠时不能加热。"
      ]
    },
    lamp: {
      name: "酒精灯",
      spec: "250 mL · 玻璃灯壶 · 棉灯芯 · 陶瓷灯芯管",
      role: [
        "加热水浴里的水，提供银镜反应所需的温度。",
        "外焰温度最高，用外焰加热石棉网。",
        "火力大小决定水浴能烧到多少度。"
      ],
      warn: [
        "灯内酒精不超过 2/3，也不能少于 1/4。",
        "绝对禁止向燃着的酒精灯里添加酒精。",
        "熄灭时用灯帽盖灭，不能用嘴吹。"
      ]
    },
    lampCap: {
      name: "酒精灯帽",
      spec: "玻璃质 · 磨口盖",
      role: [
        "盖灭火焰，隔绝空气。",
        "防止灯内酒精挥发。",
        "用完后盖好灯帽，灯芯不易结焦。"
      ],
      warn: [
        "盖灭后要再提起一次再盖上，防止形成负压吸住。",
        "不能用水浇灭酒精灯。"
      ]
    },
    rack: {
      name: "试管架",
      spec: "木质 · 五孔",
      role: [
        "竖直固定试管，加试剂时试管不会倒。",
        "让试管口朝上，滴管可以从正上方滴加。",
        "观察银镜时把试管插回架上，光线均匀。"
      ],
      warn: [
        "试管要竖直插在孔里。",
        "不要放在桌边，防止碰翻。",
        "孔里不能有水，否则试管容易滑落。"
      ]
    },
    tube: {
      name: "试管",
      spec: "18×180 mm · 硼硅玻璃 3.3 · 圆底",
      role: [
        "银镜反应的容器：银氨溶液与乙醛在这里反应。",
        "内壁必须洁净，银镜才能长在管壁上。",
        "圆底受热均匀，水浴时不易炸裂。"
      ],
      warn: [
        "实验前必须用稀 NaOH 润洗、再用蒸馏水洗净，否则长不出银镜。",
        "加热时只能水浴，不能用火焰直接烧。",
        "放进水浴后要静置，不能振荡。"
      ]
    },
    waste: {
      name: "废液缸",
      spec: "广口瓶 · 250 mL · 贴「废液缸」标签",
      role: [
        "盛放洗液和实验废液。",
        "实验结束后往里加稀盐酸，破坏残留的银氨溶液。",
        "废液集中收集，不能直接倒进下水道。"
      ],
      warn: [
        "银氨溶液久置会生成雷酸银等易爆物质，必须加酸破坏。",
        "废液缸里的液体不能倒回试剂瓶。",
        "银盐废液要回收处理。"
      ]
    },
    naoh: {
      name: "稀氢氧化钠溶液",
      spec: "NaOH 1% · 洗涤用",
      role: [
        "洗涤试管：除去管壁上的油污。",
        "油污会让银的晶核长不上去，银镜就长不成。",
        "洗完必须用蒸馏水冲净，否则残留的碱会把 Ag⁺ 沉淀掉。"
      ],
      warn: [
        "碱液有腐蚀性，取用要小心。",
        "碱洗之后一定要用蒸馏水冲洗并倒掉。",
        "不能把碱液倒进已有硝酸银的试管。"
      ]
    },
    water: {
      name: "蒸馏水",
      spec: "H₂O · 冲洗用",
      role: [
        "碱洗之后冲洗试管，把残留的 NaOH 冲掉。",
        "冲净的试管内壁水膜均匀，银镜才能长得好。",
        "不含杂质，不会引入干扰离子。"
      ],
      warn: [
        "冲洗后要把水倒干净，不能留在试管里稀释试剂。",
        "不能用自来水代替：自来水里有 Cl⁻ 等杂质。"
      ]
    },
    agno3: {
      name: "硝酸银溶液",
      spec: "AgNO₃ 2% · 棕色滴瓶 · 避光保存",
      role: [
        "提供 Ag⁺：银镜里的银全部来自硝酸银。",
        "与氨水反应生成银氨络离子。",
        "见光分解，所以用棕色瓶保存。"
      ],
      warn: [
        "AgNO₃ 见光分解，必须避光保存。",
        "银盐会腐蚀皮肤、染黑手指，取用要小心。",
        "用量约 1 mL（20 滴），加太多后面的氨水也要相应多滴。"
      ]
    },
    nh3: {
      name: "稀氨水",
      spec: "NH₃·H₂O 2%（以 NH₃ 计）· 滴瓶",
      role: [
        "先与 Ag⁺ 生成棕黑色 Ag₂O 沉淀。",
        "过量氨水再把沉淀溶解成银氨络离子。",
        "滴加的终点是「沉淀恰好溶解」。"
      ],
      warn: [
        "要逐滴加入，边滴边振荡。",
        "滴到沉淀刚刚消失就停手：滴过头银镜会发暗。",
        "氨水易挥发，用完盖好瓶盖。"
      ]
    },
    cho: {
      name: "乙醛",
      spec: "CH₃CHO · 滴瓶 · 易挥发 · 久置会聚合",
      role: [
        "还原剂：把银氨络离子还原成银。",
        "自己被氧化成乙酸（醋酸铵）。",
        "教材用量 3 滴。"
      ],
      warn: [
        "乙醛易挥发、易燃，取用后立即盖好。",
        "乙醛久置会聚合成三聚乙醛，失去还原性 —— 这是课堂演示失败最常见的原因，要现用现取。",
        "只加 3 滴：加太多反应太快，银来不及成膜，会变成黑色银粉。"
      ]
    },
    hcl: {
      name: "稀盐酸",
      spec: "HCl 1 mol/L · 废液处理用",
      role: [
        "实验结束后倒进废液缸，破坏残留的银氨溶液。",
        "银氨络离子被破坏后生成 AgCl 沉淀，不再有爆炸危险。",
        "是实验收尾必须做的一步。"
      ],
      warn: [
        "稀盐酸只能倒进废液缸，不能倒进试管：会把银氨溶液破坏掉。",
        "盐酸有腐蚀性，取用要小心。",
        "废液处理完才能离开实验台。"
      ]
    },
    dropAg: {
      name: "胶头滴管（硝酸银）",
      spec: "玻璃管 + 橡胶头 · 预装 1 mL AgNO₃ 溶液",
      role: [
        "把硝酸银溶液逐滴加进试管。",
        "一滴约 0.05 mL，1 mL 约 20 滴。",
        "用完插回棕色滴瓶。"
      ],
      warn: [
        "滴管不能伸进试管，更不能碰到试管内壁。",
        "不能平放或倒置，防止液体倒流腐蚀胶头。",
        "一支滴管只对应一瓶试剂，不能混用。"
      ]
    },
    dropNH3: {
      name: "胶头滴管（稀氨水）",
      spec: "玻璃管 + 橡胶头 · 预装 1.2 mL 稀氨水",
      role: [
        "逐滴加入稀氨水，直到沉淀恰好溶解。",
        "滴数由实验者自己控制：看到棕色沉淀消失就停。",
        "用完插回氨水滴瓶。"
      ],
      warn: [
        "要一滴一滴加，不要一次挤太多。",
        "滴过头银镜会发暗。",
        "滴管不能伸进试管。"
      ]
    },
    dropCHO: {
      name: "胶头滴管（乙醛）",
      spec: "玻璃管 + 橡胶头 · 预装 3 滴乙醛",
      role: [
        "把乙醛逐滴加进银氨溶液。",
        "滴管里预装的量就是参数面板设定的滴数。",
        "用完插回乙醛滴瓶。"
      ],
      warn: [
        "乙醛只加 3 滴。",
        "滴管不能伸进试管。",
        "用完立即插回瓶中，减少乙醛挥发。"
      ]
    },
    match: {
      name: "火柴",
      spec: "木梗 · 磷头",
      role: [
        "在火柴盒的磷面上划着。",
        "凑到灯芯上点燃酒精灯。",
        "是本实验唯一的火源。"
      ],
      warn: [
        "划着后要尽快凑到灯芯上，不要拿着火柴乱晃。",
        "火柴梗用完放在台面上，不要丢进废液缸。",
        "点完灯把灯帽盖回去。"
      ]
    },
    matchbox: {
      name: "火柴盒",
      spec: "侧面有磷面",
      role: [
        "火柴在侧面的磷面上划一下就着。",
        "放在台面上，远离试剂瓶。"
      ],
      warn: [
        "远离酒精灯和乙醛。",
        "磷面受潮就划不着。"
      ]
    }
  };
  AF.INFO = INFO;

  var UI = {
    init: function () {
      var $ = function (id) { return document.getElementById(id); };
      this.el = {
        T: $("v-p"), Ttube: $("v-w"), vTube: $("v-h"), mirror: $("v-d"), quality: $("v-ph"),
        meter: $("v-meter"), meterTxt: $("v-fill"),
        phase: $("phase"), phaseText: $("phase-text"),
        hint: $("hint"), hintText: $("hint-text"),
        info: $("info"), infoList: $("info-list"),
        tag: $("cursor-tag")
      };
      this.lastHint = "";
      this.currentPhase = "";
      $("info-close").addEventListener("click", function () { UI.hideInfo(); });
      return this;
    },

    setPhase: function (kind, text) {
      if (this.currentPhase === kind + text) return;
      this.currentPhase = kind + text;
      this.el.phase.className = kind;
      this.el.phaseText.textContent = text;
    },

    update: function (sim) {
      var e = this.el;
      e.T.innerHTML = sim.T.toFixed(1) + "<small>℃</small>";
      e.T.className = "v" + (sim.T > 55 ? " hot" : "");
      e.Ttube.innerHTML = sim.Ttube.toFixed(1) + "<small>℃</small>";
      e.Ttube.className = "v" + (sim.Ttube > 55 ? " hot" : "");
      e.vTube.innerHTML = (sim.vTube * 1000).toFixed(2) + "<small>mL</small>";
      e.mirror.innerHTML = Math.round(sim.mirror * 100) + "<small>%</small>";
      var q = sim.mirrorQ;
      // 还没开始反应时不显示质量（那时算的是"假如现在长银镜会是什么质量"）
      e.quality.innerHTML = !sim.reacted ? "—<small>银镜</small>"
        : (q >= 0.8 ? "光亮" : q >= 0.55 ? "发暗" : "银粉") + "<small>银镜</small>";
      e.quality.className = "v" + (sim.reacted && q < 0.8 ? " hot" : "");
      var f = AF.clamp(sim.convFrac(), 0, 1);
      e.meter.style.width = (f * 100).toFixed(1) + "%";
      e.meterTxt.textContent = Math.round(f * 100) + "%";

      if (sim.phase === "done") this.setPhase("done", "实验完成");
      else if (sim.phase === "reacted") this.setPhase("ok", sim.mirrorOk() ? "银镜出现" : "没有银镜");
      else if (sim.phase === "react") this.setPhase("run", "银镜生长中");
      else if (sim.phase === "bath") this.setPhase("run", "水浴加热中");
      else if (sim.phase === "reagent") this.setPhase("run", "配制银氨溶液");
      else if (sim.phase === "wash") this.setPhase("run", "洗涤试管");
      else this.setPhase("", "待开始");
    },

    hint: function (text) {
      if (text === this.lastHint) return;
      this.lastHint = text;
      if (!text) { this.el.hint.classList.remove("on"); return; }
      this.el.hintText.innerHTML = text;
      this.el.hint.classList.add("on");
    },

    showInfo: function (id) {
      var d = INFO[id];
      if (!d) return this.hideInfo();

      function sub(list) {
        return '<ul class="sub">' + list.map(function (t) {
          return "<li><span>" + t + "</span></li>";
        }).join("") + "</ul>";
      }

      this.el.infoList.innerHTML =
        '<li class="head"><b>名称：</b><span class="v">' + d.name +
          "</span><em>" + d.spec + "</em></li>" +
        '<li class="head"><b>在本实验中的作用：</b>' + sub(d.role) + "</li>" +
        '<li class="head warn"><b>注意事项：</b>' + sub(d.warn) + "</li>";

      this.el.info.classList.add("on");
    },

    hideInfo: function () { this.el.info.classList.remove("on"); },

    tag: function (x, y, text) {
      var t = this.el.tag;
      if (!text) { t.classList.remove("on"); return; }
      t.textContent = text;
      t.style.left = x + "px";
      t.style.top = y + "px";
      t.classList.add("on");
    }
  };

  var toastEl = null, toastTimer = null;
  AF.toast = function (msg) {
    if (!toastEl) {
      toastEl = document.createElement("div");
      toastEl.id = "toast";
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add("on");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove("on"); }, 1800);
  };

  AF.UI = UI;
})(window.AF);
