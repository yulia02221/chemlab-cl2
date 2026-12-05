/* ui.js — 数据面板、状态条、器材说明卡 */
window.AF = window.AF || {};
(function (AF) {
  "use strict";

  /* 三点式说明：① 名称 ② 在本实验中的作用 ③ 注意事项 */
  var INFO = {
    stand: {
      name: "铁架台",
      spec: "铸铁底座 22×14 cm · 镀铬立杆 42 cm · 铁圈",
      role: [
        "铁圈上放石棉网，石棉网上放 100 mL 小烧杯，酒精灯在下面加热。",
        "整套加热装置的重心落在底座上，保证加热时稳定。",
        "铁圈的高度可以上下移动，调节到外焰正好烧到石棉网。"
      ],
      warn: [
        "铁圈要拧紧，不能在加热时松动。",
        "烧杯必须垫石棉网，不能直接用火焰烧杯底。",
        "加热前先确认烧杯外壁干燥。"
      ]
    },
    gauze: {
      name: "石棉网",
      spec: "12.6×12.6 cm · 铁丝网 + 石棉涂层",
      role: [
        "垫在烧杯和火焰之间，使烧杯底部受热均匀。",
        "把火焰的热量摊开，避免烧杯局部过热而炸裂。",
        "本身不参与反应。"
      ],
      warn: [
        "石棉网要放平，四边搭在铁圈上。",
        "石棉涂层破损的网不能再用。",
        "不能把烧杯直接放在铁圈上加热。"
      ]
    },
    lamp: {
      name: "酒精灯",
      spec: "250 mL · 玻璃灯壶 · 棉灯芯 · 陶瓷灯芯管",
      role: [
        "把水加热到沸腾。FeCl₃ 的水解需要高温。",
        "外焰温度最高，用外焰加热石棉网。",
        "酒精灯是本实验唯一的热源。"
      ],
      warn: [
        "灯内酒精不超过 2/3，也不能少于 1/4。",
        "绝对禁止向燃着的酒精灯里添加酒精。",
        "熄灭时用灯帽盖灭，不能用嘴吹。"
      ]
    },
    lampcap: {
      name: "酒精灯帽",
      spec: "玻璃质 · 磨口盖",
      role: [
        "盖灭火焰，隔绝空气。",
        "防止灯内酒精挥发。",
        "用完后盖好灯帽，灯芯不易结焦。"
      ],
      warn: [
        "盖灭后要再提起一次再盖上，防止形成负压吸住。",
        "不能用水浇灭酒精灯。",
        "灯帽要放在灯旁，随手可取。"
      ]
    },
    prep: {
      name: "小烧杯（制备）",
      spec: "100 mL · 硼硅玻璃 3.3 · 带刻度与尖嘴",
      role: [
        "制备 Fe(OH)₃ 胶体的反应容器：加入 40 mL 蒸馏水，加热至沸腾。",
        "向沸水中逐滴加入 5~6 滴饱和 FeCl₃ 溶液。",
        "制得的胶体就留在本烧杯里，随后端到台面上做丁达尔效应实验。"
      ],
      warn: [
        "必须用蒸馏水，自来水会使胶体聚沉。",
        "滴管不能伸进烧杯，更不能碰到杯壁。",
        "液体呈红褐色就要立即停止加热。",
        "不能用玻璃棒搅拌。"
      ]
    },
    nacl: {
      name: "小烧杯（NaCl 溶液）",
      spec: "100 mL · 盛 40 mL NaCl 溶液",
      role: [
        "丁达尔效应的对照溶液之一。",
        "NaCl 溶液中的 Na⁺、Cl⁻ 直径小于 1 nm，对光几乎不散射。",
        "2026 年修订版教材把对照溶液由 CuSO₄ 改为 NaCl，就是因为它无色、对任何可见光都不散射。"
      ],
      warn: [
        "观察时要从侧面看，与光束垂直。",
        "溶液里看不到光路，但杯壁上会有一个光点。"
      ]
    },
    cuso4: {
      name: "小烧杯（CuSO₄ 溶液）",
      spec: "100 mL · 盛 40 mL 浓 CuSO₄ 溶液",
      role: [
        "丁达尔效应的对照溶液之二，用来和 Fe(OH)₃ 胶体比较颜色。",
        "浓 CuSO₄ 溶液对绿光、蓝紫光有弱散射，对红光没有。",
        "所以对照必须用红色激光笔，否则结论不严谨。"
      ],
      warn: [
        "把激光换成绿光或蓝紫光，就能看到它出现弱光路。",
        "CuSO₄ 有毒，实验后要回收。"
      ]
    },
    water: {
      name: "小烧杯（蒸馏水）",
      spec: "100 mL · 盛 40 mL 蒸馏水",
      role: [
        "丁达尔效应的对照溶液之三。",
        "纯水只有水分子，直径远小于可见光波长，没有光路。",
        "和 NaCl 溶液一起说明：溶液和纯水都不产生丁达尔效应。"
      ],
      warn: [
        "必须用蒸馏水，自来水里有悬浮颗粒，会出现假光路。"
      ]
    },
    dw: {
      name: "蒸馏水",
      spec: "H₂O · 分析纯 · 125 mL 试剂瓶",
      role: [
        "制备胶体的溶剂。用量 40 mL。",
        "必须用蒸馏水：自来水中的电解质会使 Fe(OH)₃ 胶体聚沉。",
        "同一瓶水也用来做丁达尔效应的对照。"
      ],
      warn: [
        "取用时瓶塞要倒放在台面上，瓶口不能对着自己。",
        "倒完立即盖好瓶塞。",
        "标签要朝向手心。"
      ]
    },
    fecl3: {
      name: "氯化铁溶液",
      spec: "FeCl₃ 饱和溶液 · 分析纯 · 棕色瓶避光保存",
      role: [
        "制胶的反应物：FeCl₃ + 3H₂O —Δ→ Fe(OH)₃(胶体) + 3HCl。",
        "必须用饱和溶液，稀溶液滴 5~6 滴浓度不够。",
        "棕色瓶避光保存，防止 FeCl₃ 水解变质。"
      ],
      warn: [
        "取用时瓶塞要倒放在台面上。",
        "FeCl₃ 溶液有腐蚀性，不能沾到皮肤上。",
        "必须逐滴加入，一次倒进去会直接生成沉淀。"
      ]
    },
    dropper: {
      name: "胶头滴管",
      spec: "玻璃管外径 7 mm · 红色乳胶头 · 尖嘴",
      role: [
        "吸取饱和 FeCl₃ 溶液，逐滴加入沸水中。",
        "一滴约 0.05 mL，5~6 滴约 0.3 mL。",
        "用完放回原处，不能混用。"
      ],
      warn: [
        "滴管不能伸进容器，更不能碰到容器内壁或液面。",
        "不能平放或倒置，防止液体倒流腐蚀胶头。",
        "吸液后要垂直悬空滴加。"
      ]
    },
    rod: {
      name: "玻璃棒",
      spec: "实心 φ6 mm · 长 200 mm · 两端熔圆",
      role: [
        "本实验里它是「反面教具」：搅拌会使胶体聚沉。",
        "在探索模式里可以用它搅拌，亲眼看到胶体变成沉淀。",
        "标准流程里不能使用。"
      ],
      warn: [
        "不能用玻璃棒搅拌胶体。",
        "加热时水本身的对流已经足够均匀。"
      ]
    },
    laser: {
      name: "激光笔",
      spec: "笔式 · φ1.3 cm × 13 cm · 波长 650 nm 红色",
      role: [
        "产生一束平行光，用来观察丁达尔效应。",
        "红色激光被胶体粒子散射后，在液体里形成一条明亮的光路。",
        "溶液和纯水不散射，看不到光路。"
      ],
      warn: [
        "绝对不能把激光对着眼睛或人体照射。",
        "要在暗处观察，环境光太强会掩盖散射光。",
        "要从侧面看（与光束垂直的方向），正对着光束看会伤眼。"
      ]
    }
  };
  AF.INFO = INFO;

  var PHASE = {
    empty: "未加水",
    ready: "待加热",
    heating: "加热中",
    boil: "沸腾",
    gelling: "成胶中",
    colloid: "胶体已制得",
    floc: "已聚沉",
    cooling: "冷却中"
  };

  var UI = {
    init: function () {
      var $ = function (id) { return document.getElementById(id); };
      this.el = {
        T: $("v-p"), drops: $("v-w"), colloid: $("v-h"), floc: $("v-d"), stage: $("v-ph"),
        heatBar: $("v-meter"), heatTxt: $("v-heat"),
        beamBar: $("v-beam"), beamTxt: $("v-fill"),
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
      e.drops.innerHTML = sim.drops + "<small>滴</small>";
      e.colloid.innerHTML = Math.round(sim.colloid * 100) + "<small>%</small>";
      e.floc.innerHTML = Math.round(sim.floc * 100) + "<small>%</small>";
      e.floc.className = "v" + (sim.floc > 0.5 ? " hot" : "");
      e.stage.textContent = PHASE[sim.phase] || "—";

      var h = sim.lampOn ? AF.clamp(sim.P.heat / 1.5, 0, 1) : 0;
      e.heatBar.style.width = (h * 100).toFixed(1) + "%";
      e.heatTxt.textContent = Math.round(h * 100) + "%";

      var b = 0;
      if (sim.laserOn && sim.laserTarget) b = AF.clamp(sim.scatter[sim.laserTarget] || 0, 0, 1);
      e.beamBar.style.width = (b * 100).toFixed(1) + "%";
      e.beamTxt.textContent = Math.round(b * 100) + "%";

      if (sim.phase === "floc") this.setPhase("run", "胶体已聚沉");
      else if (sim.phase === "colloid") this.setPhase("ok", "胶体已制得");
      else if (sim.phase === "boil") this.setPhase("run", "水在沸腾");
      else if (sim.phase === "gelling") this.setPhase("run", "正在成胶");
      else if (sim.phase === "heating") this.setPhase("run", "正在加热");
      else if (sim.phase === "cooling") this.setPhase("", "冷却中");
      else if (sim.phase === "empty") this.setPhase("", "未加水");
      else this.setPhase("", "待加热");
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
