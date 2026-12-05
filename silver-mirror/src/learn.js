/* learn.js — 右侧「公式」「思考」两页引擎：方程式卡片（点击飞到对应装置）与思考题。
   内容来自 AF.SPEC.formulas / AF.SPEC.think / AF.SPEC.curve，见 content.js。 */
window.AF = window.AF || {};
(function (AF) {
  "use strict";

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;"); }
  function GROUPS() { return (AF.SPEC && AF.SPEC.formulas) || []; }
  function THINK() { return (AF.SPEC && AF.SPEC.think) || []; }

  /* 每条方程式：e 方程式、n 一句话说明、at 镜头对准的装置（世界坐标）、r 取景半径、mic 微观动画 id */

  function focus(it) {
    if (!AF.app || !AF.app.focus) return;
    AF.app.focus(it.at[0], it.at[1], it.at[2], it.r, 0, 1.30);
  }

  function renderFormula() {
    var pane = $("pane-formula");
    if (!pane) return;
    var html = "";
    GROUPS().forEach(function (g) {
      html += '<div class="sec"><h3>' + esc(g.t) + "</h3>";
      g.items.forEach(function (it) {
        html += '<button class="fx-c" type="button">' +
          '<div class="fx-e">' + it.e + "</div>" +
          '<div class="fx-n">' + esc(it.n) + "</div></button>";
      });
      html += "</div>";
    });
    pane.innerHTML = html;
    pane.addEventListener("click", function (e) {
      var b = e.target.closest(".fx-c");
      if (!b) return;
      var all = pane.querySelectorAll(".fx-c");
      var i = Array.prototype.indexOf.call(all, b);
      Array.prototype.forEach.call(all, function (x) { x.classList.toggle("on", x === b); });
      var it = null, G = GROUPS();
      for (var g = 0, k = 0; g < G.length && !it; g++) {
        for (var j = 0; j < G[g].items.length; j++, k++) if (k === i) it = G[g].items[j];
      }
      if (!it) return;
      focus(it);
      if (AF.Micro && it.mic) AF.Micro.play(it.mic);
    });
  }

  function renderThink() {
    var pane = $("pane-think");
    if (!pane) return;
    var html = "";
    THINK().forEach(function (t, i) {
      html += '<div class="qz"><p class="qz-q"><b>' + (i + 1 < 10 ? "0" : "") + (i + 1) + "</b>" +
        esc(t.q) + '</p><button class="qz-a" type="button">查看解答</button>' +
        '<p class="qz-p">' + esc(t.a) + "</p></div>";
    });
    pane.innerHTML = html;
    pane.addEventListener("click", function (e) {
      var b = e.target.closest(".qz-a");
      if (!b) return;
      var card = b.closest(".qz");
      var open = card.classList.toggle("open");
      b.textContent = open ? "收起解答" : "查看解答";
    });
  }

  /* ------------------------------------------------------------ 曲线 */
  var CV = { pts: [], lastT: 0, canvas: null, ctx: null };

  function curveSpec() { return (AF.SPEC && AF.SPEC.curve) || null; }

  function cvInit() {
    var host = $("curve");
    var cs = curveSpec();
    if (!host || !cs) return;
    host.innerHTML = '<canvas></canvas><div class="cv-cap"><span>' + esc(cs.label) + "</span>" +
      "<span>" + cs.series.map(function (s, i) {
        return '<i class="lg lg-' + (i ? "b" : "a") + '"></i>' + esc(s.name);
      }).join("　") + "</span></div>";
    CV.canvas = host.querySelector("canvas");
    CV.ctx = CV.canvas.getContext("2d");
  }

  // 与仿真同一步长采样：曲线和读数必须是同一个数据源，不能各画各的
  CV.sample = function (sim, dt) {
    var cs = curveSpec();
    if (!cs) return;
    if (sim.t < CV.lastT - 1e-6) {
      CV.pts = [];
      cs.series.forEach(function (s) { if (s.reset) s.reset(); });
    }
    CV.lastT = sim.t;
    if (sim.t <= 0) return;
    var n = CV.pts.length;
    if (n && sim.t - CV.pts[n - 1][0] < 0.2) return;
    var row = [sim.t];
    cs.series.forEach(function (s) { row.push(s.get(sim)); });
    CV.pts.push(row);
    if (CV.pts.length > 900) CV.pts.splice(0, 300);
  };

  CV.draw = function () {
    var c = CV.canvas, g = CV.ctx, cs = curveSpec();
    if (!c || !g || !cs) return;
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var w = c.clientWidth, h = c.clientHeight;
    if (!w || !h) return;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
      c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    var p = CV.pts;
    var padL = 30, padR = 8, padT = 10, padB = 18;
    var pw = w - padL - padR, ph = h - padT - padB;
    var tMax = Math.max(20, p.length ? p[p.length - 1][0] : 0);
    var vMax = 5, i, k;
    for (i = 0; i < p.length; i++) {
      for (k = 1; k < p[i].length; k++) vMax = Math.max(vMax, p[i][k]);
    }
    vMax = Math.ceil(vMax / 5) * 5;

    g.font = "10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
    g.textBaseline = "middle";
    var th = AF.Theme;
    g.strokeStyle = th ? th.css("--cv-grid", "rgba(255,255,255,0.07)") : "rgba(255,255,255,0.07)";
    g.fillStyle = th ? th.css("--cv-axis", "rgba(255,255,255,0.32)") : "rgba(255,255,255,0.32)";
    g.lineWidth = 1;
    for (k = 0; k <= 2; k++) {
      var y = padT + ph * k / 2;
      g.beginPath(); g.moveTo(padL, y + 0.5); g.lineTo(w - padR, y + 0.5); g.stroke();
      g.textAlign = "right";
      g.fillText(String(Math.round(vMax * (1 - k / 2))), padL - 6, y);
    }
    g.textAlign = "center";
    g.fillText("0", padL, h - 8);
    g.fillText(tMax.toFixed(0) + " s", w - padR - 12, h - 8);

    cs.series.forEach(function (s, si) {
      var idx = si + 1;
      if (p.length < 2) return;
      g.beginPath();
      for (var i = 0; i < p.length; i++) {
        var x = padL + pw * p[i][0] / tMax;
        var yy = padT + ph * (1 - p[i][idx] / vMax);
        if (i) g.lineTo(x, yy); else g.moveTo(x, yy);
      }
      g.strokeStyle = s.color; g.lineWidth = 1.6;
      g.lineJoin = "round"; g.stroke();
    });
  };

  AF.Curve = CV;
  AF.Learn = {
    init: function () { renderFormula(); renderThink(); cvInit(); CV.draw(); },
    tick: function (sim, dt) {
      var cs = curveSpec();
      if (cs) cs.series.forEach(function (s) { if (s.acc) s.acc(sim, dt); });
      CV.sample(sim, dt);
    },
    paint: function () { CV.draw(); }
  };
})(window.AF);
