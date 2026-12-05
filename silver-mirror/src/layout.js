/* layout.js — 三栏可收起布局：栏位开合、面板标签、可用区域与相机视口偏移 */
window.AF = window.AF || {};
(function (AF) {
  "use strict";

  var GAP = 16, TOP = 62;

  var L = {
    left: true,
    right: true,
    k: 1,            // 相机拉远倍数：让"按整屏取景"的机位在可用区域内仍然完整
    kGoal: 1,
    free: { l: GAP, r: GAP, t: TOP, b: GAP },
    tab: "param"
  };

  function $(id) { return document.getElementById(id); }
  function railW(side) {
    var v = getComputedStyle(document.documentElement).getPropertyValue(
      side === "left" ? "--rail-l" : "--rail-r");
    return parseFloat(v) || (side === "left" ? 292 : 316);
  }

  var varCache = {};
  function setVar(name, px) {
    if (varCache[name] === px) return;
    varCache[name] = px;
    document.body.style.setProperty(name, px + "px");
  }

  /* ------------------------------------------------------------ 实验速度 */
  AF.Speed = {
    value: 1,
    set: function (v) {
      this.value = AF.clamp(v, 0.1, 8);
      var box = $("speed");
      if (!box) return;
      Array.prototype.forEach.call(box.querySelectorAll("button"), function (b) {
        b.classList.toggle("on", Number(b.getAttribute("data-speed")) === this.value);
      }, this);
      if (AF.onSpeed) AF.onSpeed(this.value);
    }
  };

  /* -------------------------------------------------------------- 界面主题 */
  var THEME_KEY = "chemlab.theme";
  var themeSubs = [];
  var Theme = {
    value: "dark",
    set: function (v) {
      v = v === "light" ? "light" : "dark";
      Theme.value = v;
      document.body.classList.toggle("light", v === "light");
      try { localStorage.setItem(THEME_KEY, v); } catch (e) {}
      var seg = $("theme-seg");
      if (seg) {
        Array.prototype.forEach.call(seg.querySelectorAll("button"), function (b) {
          b.classList.toggle("on", b.getAttribute("data-theme") === v);
        });
      }
      // 曲线和微观视窗是画布画的，拿不到 CSS 变量，换主题后要重画
      if (AF.Learn && AF.Learn.paint) AF.Learn.paint();
      if (AF.Micro && AF.Micro.repaint) AF.Micro.repaint();
      themeSubs.forEach(function (fn) { fn(v); });
    },
    css: function (name, fallback) {
      var v = getComputedStyle(document.body).getPropertyValue(name);
      return (v && v.trim()) || fallback;
    },
    onChange: function (fn) { themeSubs.push(fn); }
  };
  AF.Theme = Theme;
  (function () {
    var v = "dark";
    try { v = localStorage.getItem(THEME_KEY) || "dark"; } catch (e) {}
    Theme.set(v);
  })();

  /* -------------------------------------------------------------- 栏位开合 */
  L.set = function (side, open) {
    if (side === "left") L.left = !!open;
    else L.right = !!open;
    document.body.classList.toggle(side === "left" ? "left-open" : "right-open", !!open);
    L.measure();
  };

  L.toggle = function (side) { L.set(side, side === "left" ? !L.left : !L.right); };

  /* ---------------------------------------------------------------- 标签页 */
  L.showTab = function (name) {
    L.tab = name;
    var tabs = $("tabs");
    if (tabs) {
      Array.prototype.forEach.call(tabs.querySelectorAll("button"), function (b) {
        b.classList.toggle("on", b.getAttribute("data-tab") === name);
      });
    }
    ["param", "data", "formula", "think", "view"].forEach(function (k) {
      var p = $("pane-" + k);
      if (p) p.classList.toggle("on", k === name);
    });
    if (AF.onTab) AF.onTab(name);
  };

  /* -------------------------------------------------- 可用区域与相机偏移 */
  L.measure = function () {
    var w = window.innerWidth, h = window.innerHeight;
    var f = L.free;
    f.l = L.left ? railW("left") + GAP * 2 : GAP;
    f.r = L.right ? railW("right") + GAP * 2 : GAP;
    f.t = TOP;
    setVar("--pad-l", f.l);
    setVar("--pad-r", f.r);

    // 底栏高度会随按钮数量变化，量出来再算下边界
    var a = $("actions");
    var ar = a ? a.getBoundingClientRect() : null;
    var ah = ar && ar.height > 2 ? Math.round(ar.height) : 0;
    f.b = ah ? Math.max(GAP, h - ar.top + 8) : GAP;
    setVar("--act-h", ah);

    var fw = Math.max(120, w - f.l - f.r);
    var fh = Math.max(120, h - f.t - f.b);
    L.kGoal = AF.clamp(Math.max(w / fw, h / fh), 1, 1.9);
    return f;
  };

  L.applyCamera = function (camera) {
    var w = window.innerWidth, h = window.innerHeight;
    var f = L.free;
    camera.aspect = w / h;
    // 让画面中心落在可用区域中心：整幅画面的中心点 → 屏幕 (w/2 - ox, h/2 - oy)
    camera.setViewOffset(w, h, (f.r - f.l) / 2, (f.b - f.t) / 2, w, h);
  };

  L.step = function (dt) {
    L.k = AF.damp(L.k, L.kGoal, 7, dt);
    if (Math.abs(L.k - L.kGoal) < 0.001) L.k = L.kGoal;
  };

  /* ------------------------------------------------------------------ init */
  L.init = function () {
    var tl = $("rail-left-toggle"), tr = $("rail-right-toggle");
    if (tl) tl.addEventListener("click", function () { L.toggle("left"); });
    if (tr) tr.addEventListener("click", function () { L.toggle("right"); });

    var tabs = $("tabs");
    if (tabs) {
      tabs.addEventListener("click", function (e) {
        var b = e.target.closest("button");
        if (b) L.showTab(b.getAttribute("data-tab"));
      });
    }

    var sp = $("speed");
    if (sp) {
      sp.addEventListener("click", function (e) {
        var b = e.target.closest("button");
        if (b) AF.Speed.set(Number(b.getAttribute("data-speed")));
      });
    }

    var th = $("theme-seg");
    if (th) {
      th.addEventListener("click", function (e) {
        var b = e.target.closest("button");
        if (b) Theme.set(b.getAttribute("data-theme"));
      });
      Theme.set(Theme.value);      // 补上按钮的 on 状态（脚本加载时按钮还没生成）
    }

    window.addEventListener("resize", L.measure);
    L.measure();
    L.measure();          // 第二遍：内边距生效后底栏高度才是最终值
    L.k = L.kGoal;
  };

  AF.Layout = L;
})(window.AF);
