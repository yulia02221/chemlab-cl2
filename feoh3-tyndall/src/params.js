/* params.js — 参数面板引擎：每一项都真的参与仿真，改错了有看得见的后果。
   内容（有哪些参数、范围、提示、判错）来自 AF.SPEC.params，见 content.js。 */
window.AF = window.AF || {};
(function (AF) {
  "use strict";

  function spec() { return (AF.SPEC && AF.SPEC.params) || { sliders: [], segs: [] }; }
  function SLIDERS() { return spec().sliders || []; }
  function SEGS() { return spec().segs || []; }
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;"); }

  var P = { rows: [], sim: null };

  function valText(d, v) {
    return (d.fmt ? d.fmt(v) : v.toFixed(d.digits)) + "<small>" + d.unit + "</small>";
  }

  P.build = function (sim) {
    P.sim = sim;
    var host = document.getElementById("pane-param");
    if (!host) return;
    var h = '<p class="prm-warn" id="prm-warn"></p><div class="sec"><h3>' +
      esc(spec().group || "反应条件") + "</h3>";
    SLIDERS().forEach(function (d) {
      h += '<div class="prm" data-k="' + d.k + '">' +
        '<div class="prm-h"><span class="k">' + d.label + '</span><span class="v"></span></div>' +
        '<input type="range" min="' + d.min + '" max="' + d.max + '" step="' + d.step + '">' +
        '<div class="scale"><span>' + d.scale[0] + "</span><span>" + d.scale[1] +
        "</span><span>" + d.scale[2] + "</span></div>" +
        '<p class="tip">' + d.tip + "</p></div>";
    });
    h += "</div>";

    if (SEGS().length) {
      h += '<div class="sec"><h3>' + esc(spec().segGroup || "装置选项") + "</h3>";
      SEGS().forEach(function (d) {
        h += '<div class="prm" data-k="' + d.k + '">' +
          '<div class="prm-h"><span class="k">' + d.label + "</span></div>" +
          '<div class="seg3">' + d.opts.map(function (o) {
            return '<button data-v="' + o.v + '">' + o.t + "</button>";
          }).join("") + "</div>" +
          '<p class="tip">' + d.tip + "</p></div>";
      });
      h += "</div>";
    }

    h += '<div class="sec"><button class="mbtn" id="prm-default">恢复默认条件</button></div>';
    host.innerHTML = h;

    P.rows = [];
    Array.prototype.forEach.call(host.querySelectorAll(".prm"), function (el) {
      var k = el.getAttribute("data-k");
      var d = SLIDERS().filter(function (x) { return x.k === k; })[0] ||
              SEGS().filter(function (x) { return x.k === k; })[0];
      var row = { k: k, d: d, el: el, input: el.querySelector("input"), v: el.querySelector(".prm-h .v") };
      P.rows.push(row);

      if (row.input) {
        row.input.addEventListener("input", function () {
          var v = Number(row.input.value);
          if (d.locked && d.locked(sim)) { P.sync(); return; }
          sim.setParam(k, v);
          P.paint(row);
        });
      } else {
        el.querySelector(".seg3").addEventListener("click", function (e) {
          var b = e.target.closest("button");
          if (!b) return;
          if (d.locked && d.locked(sim)) { P.sync(); return; }
          sim.setParam(k, b.getAttribute("data-v"));
          P.sync();
        });
      }
    });

    var db = document.getElementById("prm-default");
    if (db) db.addEventListener("click", function () {
      var D = AF.Sim.DEFAULTS, key;
      for (key in D) sim.setParam(key, D[key]);
      P.sync();
    });

    P.sync();
  };

  /* 把仿真里的值写回控件（重置、演示切换之后调用） */
  P.sync = function () {
    if (!P.sim) return;
    P.rows.forEach(function (row) {
      if (row.input) row.input.value = P.sim.P[row.k];
      P.paint(row);
    });
  };

  P.paint = function (row) {
    var sim = P.sim, v = sim.P[row.k];
    if (row.input) {
      row.v.innerHTML = valText(row.d, v);
      var locked = !!(row.d.locked && row.d.locked(sim));
      row.input.disabled = locked;
      row.el.classList.toggle("bad", !!(row.d.bad && row.d.bad(v)));
      row.el.classList.toggle("lock", locked);
    } else {
      var lk = !!(row.d.locked && row.d.locked(sim));
      Array.prototype.forEach.call(row.el.querySelectorAll(".seg3 button"), function (b) {
        var on = b.getAttribute("data-v") === v;
        b.classList.toggle("on", on);
        b.disabled = lk;
        var o = row.d.opts.filter(function (x) { return x.v === b.getAttribute("data-v"); })[0];
        b.classList.toggle("bad", on && !!o.bad);
      });
      row.el.classList.toggle("lock", lk);
      row.el.classList.toggle("bad", !!(row.d.bad && row.d.bad(v)));
    }
    row.key = null;   // 手动重画过，缓存作废，下一帧再比对
  };

  /* 面板顶部的后果提示：把"改错了会怎样"直接说出来 */
  P.warn = function (sim) {
    var f = spec().warn;
    return f ? f(sim) : "";
  };

  /* 每帧调用：只有值或锁定状态变了才重画 */
  P.tick = function () {
    var sim = P.sim;
    if (!sim) return;
    P.rows.forEach(function (row) {
      var key = String(sim.P[row.k]) + "|" +
        (row.d.locked && row.d.locked(sim) ? 1 : 0);
      if (row.key === key) return;
      P.paint(row);
      row.key = key;
    });
    var w = P.warn(sim);
    if (w !== P.lastWarn) {
      P.lastWarn = w;
      var el = document.getElementById("prm-warn");
      if (el) { el.textContent = w; el.classList.toggle("on", !!w); }
    }
  };

  AF.Params = P;
})(window.AF);
