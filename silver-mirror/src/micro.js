/* micro.js — 微观粒子视窗引擎：球棍模型演示反应前后原子怎么重新组合。
   EL（元素配色半径）与 MOL（分子几何）是跨实验共用的器材库，缺分子就往里加；
   反应表属于实验内容，写在 content.js 的 AF.SPEC.rx 里。 */
window.AF = window.AF || {};
(function (AF) {
  "use strict";

  function $(id) { return document.getElementById(id); }

  var EL = {
    H:  { c: "#f1f4f6", t: "#1c2127", r: 0.30 },
    O:  { c: "#e2574f", t: "#ffffff", r: 0.40 },
    Cl: { c: "#7ed067", t: "#10240c", r: 0.48 },
    Na: { c: "#b48cf0", t: "#1a1030", r: 0.52 },
    K:  { c: "#c58cf0", t: "#1a1030", r: 0.54 },
    Mn: { c: "#9a86c8", t: "#161226", r: 0.52 },
    Cu: { c: "#e08a4a", t: "#2a1505", r: 0.50 },
    Fe: { c: "#c8714a", t: "#2a1205", r: 0.50 },
    I:  { c: "#8a5cd0", t: "#ffffff", r: 0.56 },
    Ag: { c: "#cfd6dc", t: "#1c2127", r: 0.54 },
    N:  { c: "#5b8cf0", t: "#ffffff", r: 0.42 },
    C:  { c: "#59606a", t: "#ffffff", r: 0.46 }
  };

  /* 分子：a = [元素, x, y]，b = 成键的原子下标对 */
  var MOL = {
    HCl:    { a: [["H", -0.55, 0], ["Cl", 0.55, 0]], b: [[0, 1]] },
    Cl2:    { a: [["Cl", -0.55, 0], ["Cl", 0.55, 0]], b: [[0, 1]] },
    H2O:    { a: [["O", 0, 0], ["H", -0.62, 0.46], ["H", 0.62, 0.46]], b: [[0, 1], [0, 2]] },
    HClO:   { a: [["Cl", -0.62, 0], ["O", 0.32, 0], ["H", 0.92, 0.52]], b: [[0, 1], [1, 2]] },
    O2:     { a: [["O", -0.5, 0], ["O", 0.5, 0]], b: [[0, 1]] },
    H2:     { a: [["H", -0.4, 0], ["H", 0.4, 0]], b: [[0, 1]] },
    NaOH:   { a: [["Na", -0.9, 0], ["O", 0, 0], ["H", 0.62, 0.46]], b: [[0, 1], [1, 2]] },
    NaCl:   { a: [["Na", -0.55, 0], ["Cl", 0.55, 0]], b: [[0, 1]] },
    NaClO:  { a: [["Na", -1.0, 0], ["O", 0, 0], ["Cl", 0.82, 0]], b: [[0, 1], [1, 2]] },
    Na:     { a: [["Na", 0, 0]], b: [] },
    MnO2:   { a: [["Mn", 0, 0], ["O", -0.72, 0.42], ["O", 0.72, 0.42]], b: [[0, 1], [0, 2]] },
    MnCl2:  { a: [["Cl", -0.92, 0.3], ["Mn", 0, 0], ["Cl", 0.92, 0.3]], b: [[0, 1], [1, 2]] },
    Cu:     { a: [["Cu", 0, 0]], b: [] },
    CuCl2:  { a: [["Cl", -0.92, 0.3], ["Cu", 0, 0], ["Cl", 0.92, 0.3]], b: [[0, 1], [1, 2]] },
    Fe:     { a: [["Fe", 0, 0]], b: [] },
    FeCl3:  { a: [["Fe", 0, 0], ["Cl", 0.98, 0], ["Cl", -0.5, 0.86], ["Cl", -0.5, -0.86]], b: [[0, 1], [0, 2], [0, 3]] },
    KI:     { a: [["K", -0.55, 0], ["I", 0.55, 0]], b: [[0, 1]] },
    KCl:    { a: [["K", -0.55, 0], ["Cl", 0.55, 0]], b: [[0, 1]] },
    I2:     { a: [["I", -0.6, 0], ["I", 0.6, 0]], b: [[0, 1]] },
    AgNO3:  { a: [["Ag", -1.1, 0], ["N", 0, 0], ["O", 0.52, 0.86], ["O", 0.52, -0.86], ["O", 1.02, 0]],
              b: [[0, 1], [1, 2], [1, 3], [1, 4]] },
    AgCl:   { a: [["Ag", -0.55, 0], ["Cl", 0.55, 0]], b: [[0, 1]] },
    NaNO3:  { a: [["Na", -1.1, 0], ["N", 0, 0], ["O", 0.52, 0.86], ["O", 0.52, -0.86], ["O", 1.02, 0]],
              b: [[0, 1], [1, 2], [1, 3], [1, 4]] },
    NH3:    { a: [["N", 0, 0], ["H", -0.72, 0.42], ["H", 0.72, 0.42], ["H", 0, -0.82]], b: [[0, 1], [0, 2], [0, 3]] },
    NH3H2O: { a: [["N", -0.55, 0], ["H", -1.27, 0.42], ["H", -0.55, -0.82], ["H", 0.17, 0.42],
                   ["O", 0.72, 0], ["H", 1.34, 0.42], ["H", 0.72, -0.82]],
              b: [[0, 1], [0, 2], [0, 3], [0, 4], [4, 5], [4, 6]] },
    NH4:    { a: [["N", 0, 0], ["H", -0.72, 0.42], ["H", 0.72, 0.42], ["H", 0, -0.82], ["H", 0, 0.82]],
              b: [[0, 1], [0, 2], [0, 3], [0, 4]] },
    OH:     { a: [["O", -0.3, 0], ["H", 0.34, 0.42]], b: [[0, 1]] },

    /* ---- 乙醛银镜反应用到的分子 ---- */
    AgOH:   { a: [["Ag", -0.55, 0], ["O", 0.35, 0], ["H", 0.95, 0.45]], b: [[0, 1], [1, 2]] },
    Ag2O:   { a: [["Ag", -0.95, 0], ["O", 0, 0], ["Ag", 0.95, 0]], b: [[0, 1], [1, 2]] },
    // [Ag(NH₃)₂]OH：银氨络离子 + 氢氧根
    "Ag(NH3)2OH": {
      a: [["Ag", 0, 0],
          ["N", -1.0, 0.55], ["H", -1.6, 0.25], ["H", -1.0, 1.27], ["H", -1.0, -0.17],
          ["N", 1.0, 0.55], ["H", 1.6, 0.25], ["H", 1.0, 1.27], ["H", 1.0, -0.17],
          ["O", 0, -1.0], ["H", 0.62, -1.4]],
      b: [[0, 1], [1, 2], [1, 3], [1, 4], [0, 5], [5, 6], [5, 7], [5, 8], [0, 9], [9, 10]]
    },
    // [Ag(NH₃)₂]⁺
    "Ag(NH3)2": {
      a: [["Ag", 0, 0],
          ["N", -1.0, 0.55], ["H", -1.6, 0.25], ["H", -1.0, 1.27], ["H", -1.0, -0.17],
          ["N", 1.0, 0.55], ["H", 1.6, 0.25], ["H", 1.0, 1.27], ["H", 1.0, -0.17]],
      b: [[0, 1], [1, 2], [1, 3], [1, 4], [0, 5], [5, 6], [5, 7], [5, 8]]
    },
    CH3CHO: { a: [["C", -0.62, 0], ["C", 0.42, 0], ["O", 0.98, 0.78], ["H", 0.98, -0.62],
                  ["H", -1.32, 0.52], ["H", -1.32, -0.52], ["H", -0.62, -0.95]],
              b: [[0, 1], [1, 2], [1, 3], [0, 4], [0, 5], [0, 6]] },
    CH3COOH: { a: [["C", -0.62, 0], ["C", 0.42, 0], ["O", 0.98, 0.78], ["O", 0.98, -0.78], ["H", 1.62, -0.78],
                   ["H", -1.32, 0.52], ["H", -1.32, -0.52], ["H", -0.62, -0.95]],
               b: [[0, 1], [1, 2], [1, 3], [3, 4], [0, 5], [0, 6], [0, 7]] },
    CH3COO: { a: [["C", -0.62, 0], ["C", 0.42, 0], ["O", 0.98, 0.78], ["O", 0.98, -0.78],
                  ["H", -1.32, 0.52], ["H", -1.32, -0.52], ["H", -0.62, -0.95]],
              b: [[0, 1], [1, 2], [1, 3], [0, 4], [0, 5], [0, 6]] },
    CH3COONH4: { a: [["C", -1.5, 0], ["C", -0.45, 0], ["O", 0.1, 0.78], ["O", 0.1, -0.78],
                     ["H", -2.2, 0.5], ["H", -2.2, -0.5], ["H", -1.5, -0.95],
                     ["N", 1.6, 0], ["H", 2.3, 0.5], ["H", 2.3, -0.5], ["H", 1.6, 0.95], ["H", 1.6, -0.95]],
                 b: [[0, 1], [1, 2], [1, 3], [0, 4], [0, 5], [0, 6], [7, 8], [7, 9], [7, 10], [7, 11]] },
    NH4NO3: { a: [["N", -1.3, 0], ["H", -2.0, 0.5], ["H", -2.0, -0.5], ["H", -1.3, 0.95], ["H", -1.3, -0.95],
                  ["N", 0.6, 0], ["O", 1.12, 0.86], ["O", 1.12, -0.86], ["O", 1.62, 0]],
              b: [[0, 1], [0, 2], [0, 3], [0, 4], [5, 6], [5, 7], [5, 8]] },
    Ag:     { a: [["Ag", 0, 0]], b: [] },
    O:      { a: [["O", 0, 0]], b: [] }
  };

  /* 反应：r/p = [分子, 个数]；map = [反应物分子序号, 原子下标, 生成物分子序号, 原子下标]。
     反应表属于实验内容，写在 content.js 的 AF.SPEC.rx 里。 */
  function RX() { return (AF.SPEC && AF.SPEC.rx) || {}; }

  /* ------------------------------------------------------------ 展开与布局 */
  function expand(spec) {
    var out = [];
    spec.forEach(function (s) {
      var m = MOL[s[0]];
      if (!m) throw new Error("micro: 未知分子 " + s[0]);
      for (var i = 0; i < s[1]; i++) out.push({ name: s[0], m: m });
    });
    return out;
  }

  function bbox(m) {
    var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    m.a.forEach(function (a) {
      var r = EL[a[0]].r;
      x0 = Math.min(x0, a[1] - r); x1 = Math.max(x1, a[1] + r);
      y0 = Math.min(y0, a[2] - r); y1 = Math.max(y1, a[2] + r);
    });
    return { x0: x0, x1: x1, y0: y0, y1: y1 };
  }

  // 一侧排成若干行，返回每个分子的偏移和这一侧的总宽高
  function flow(list, maxW) {
    var x = 0, y = 0, rowH = 0, w = 0, offs = [];
    list.forEach(function (it) {
      var b = bbox(it.m), mw = b.x1 - b.x0, mh = b.y1 - b.y0;
      if (x + mw > maxW && x > 0) { x = 0; y += rowH + 0.75; rowH = 0; }
      offs.push({ dx: x - b.x0, dy: y - b.y0, w: mw, h: mh, cy: y + mh / 2, cx: x + mw / 2 });
      x += mw + 0.45; w = Math.max(w, x - 0.45); rowH = Math.max(rowH, mh);
    });
    return { offs: offs, w: w, h: y + rowH };
  }

  function build(id) {
    var rx = RX()[id];
    if (!rx) return null;
    var R = expand(rx.r), P = expand(rx.p);
    var lr = flow(R, 5.6), lp = flow(P, 5.6);
    var gapX = 1.5, offP = lr.w + gapX;

    // 原子表只收反应物一侧；每个原子记下自己的起点和它映射到的终点
    var atoms = [], bondsR = [], bondsP = [];
    R.forEach(function (it, mi) {
      var o = lr.offs[mi], base = atoms.length;
      it.m.a.forEach(function (a) {
        atoms.push({ el: a[0], x0: o.dx + a[1], y0: o.dy + a[2], x1: 0, y1: 0 });
      });
      it.m.b.forEach(function (b) { bondsR.push([base + b[0], base + b[1]]); });
    });

    var pAtoms = [], pBonds = [];
    P.forEach(function (it, mi) {
      var o = lp.offs[mi], base = pAtoms.length;
      it.m.a.forEach(function (a) {
        pAtoms.push({ el: a[0], x: offP + o.dx + a[1], y: o.dy + a[2] });
      });
      it.m.b.forEach(function (b) { pBonds.push([base + b[0], base + b[1]]); });
    });

    // 分子序号 + 分子内原子下标 → 展开后的全局下标
    function flat(list, mi, ai) {
      var n = 0;
      for (var i = 0; i < mi; i++) n += list[i].m.a.length;
      return n + ai;
    }

    var toR = new Array(pAtoms.length);
    var usedR = 0;
    rx.map.forEach(function (mp) {
      var ri = flat(R, mp[0], mp[1]), pi = flat(P, mp[2], mp[3]);
      if (atoms[ri].el !== pAtoms[pi].el) {
        console.warn("micro: 元素不守恒", id, atoms[ri].el, pAtoms[pi].el);
        return;
      }
      if (toR[pi] !== undefined) console.warn("micro: 生成物原子被映射两次", id, pi);
      toR[pi] = ri;
      atoms[ri].mapped = true;
      atoms[ri].x1 = pAtoms[pi].x;
      atoms[ri].y1 = pAtoms[pi].y;
      usedR++;
    });
    for (var k = 0; k < atoms.length; k++) {
      if (!atoms[k].mapped) console.warn("micro: 反应物原子没有映射", id, atoms[k].el);
    }
    for (k = 0; k < toR.length; k++) {
      if (toR[k] === undefined) console.warn("micro: 生成物原子没有映射", id, pAtoms[k].el);
    }
    if (usedR !== atoms.length) console.warn("micro: 映射条数与原子数不符", id, usedR, atoms.length);

    pBonds.forEach(function (b) {
      if (toR[b[0]] !== undefined && toR[b[1]] !== undefined) bondsP.push([toR[b[0]], toR[b[1]]]);
    });

    return {
      rx: rx, atoms: atoms, bondsR: bondsR, bondsP: bondsP,
      R: R, P: P, layR: lr, layP: lp, offP: offP,
      totalW: offP + lp.w, totalH: Math.max(lr.h, lp.h)
    };
  }

  /* ------------------------------------------------------------------ 绘制 */
  var S = { on: false, id: null, scene: null, t: 0, raf: 0, last: 0 };

  var T_IN = 0.9, T_HOLD = 1.3, T_MOVE = 2.2;

  function draw() {
    var c = S.canvas, g = S.ctx, sc = S.scene;
    if (!c || !g || !sc) return;
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var w = c.clientWidth, h = c.clientHeight;
    if (!w || !h) return;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
      c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);

    var pad = 16, lab = 13;
    var k = Math.min((w - pad * 2) / sc.totalW, (h - pad * 2 - lab) / sc.totalH);
    var ox = (w - sc.totalW * k) / 2, oy = (h - lab - sc.totalH * k) / 2;
    var th = AF.Theme;
    var bondCol = th ? th.css("--mi-bond", "rgba(210,220,228,1)") : "rgba(210,220,228,1)";
    var labCol = th ? th.css("--mi-label", "#a5b0ba") : "#a5b0ba";

    var t = S.t;
    var aIn = AF.clamp(t / T_IN, 0, 1);
    var mv = AF.clamp((t - T_IN - T_HOLD) / T_MOVE, 0, 1);
    var mvE = mv * mv * (3 - 2 * mv);
    var aBondsR = (1 - AF.clamp(mv / 0.35, 0, 1)) * aIn;
    var aBondsP = AF.clamp((mv - 0.6) / 0.4, 0, 1);
    var aLabR = aIn * (1 - AF.clamp(mv / 0.25, 0, 1));
    var aLabP = AF.clamp((mv - 0.75) / 0.25, 0, 1);

    function px(a) { return ox + (a.x0 + (a.x1 - a.x0) * mvE) * k; }
    function py(a) { return oy + (a.y0 + (a.y1 - a.y0) * mvE) * k + (1 - aIn) * 10; }

    // 键
    function bond(i, j, alpha) {
      if (alpha <= 0.01) return;
      var A = sc.atoms[i], B = sc.atoms[j];
      g.globalAlpha = alpha * 0.9;
      g.strokeStyle = bondCol;
      g.lineWidth = Math.max(2, k * 0.16);
      g.lineCap = "round";
      g.beginPath(); g.moveTo(px(A), py(A)); g.lineTo(px(B), py(B)); g.stroke();
    }
    sc.bondsR.forEach(function (b) { bond(b[0], b[1], aBondsR); });
    sc.bondsP.forEach(function (b) { bond(b[0], b[1], aBondsP); });

    // 原子
    g.globalAlpha = aIn;
    sc.atoms.forEach(function (a) {
      var e = EL[a.el], r = e.r * k, x = px(a), y = py(a);
      var grd = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
      grd.addColorStop(0, "#ffffff");
      grd.addColorStop(0.28, e.c);
      grd.addColorStop(1, shade(e.c, 0.55));
      g.fillStyle = grd;
      g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fill();
      g.fillStyle = e.t;
      g.font = "600 " + Math.max(8, Math.round(r * 0.95)) + "px system-ui, sans-serif";
      g.textAlign = "center"; g.textBaseline = "middle";
      g.fillText(a.el, x, y + 0.5);
    });

    // 分子式
    g.font = "10px system-ui, sans-serif";
    g.textAlign = "center"; g.textBaseline = "top";
    function label(list, lay, xoff, alpha) {
      if (alpha <= 0.01) return;
      g.globalAlpha = alpha * 0.72;
      g.fillStyle = labCol;
      list.forEach(function (it, mi) {
        var o = lay.offs[mi];
        g.fillText(it.name.replace(/(\d)/g, function (d) {
          return "₀₁₂₃₄₅₆₇₈₉"[+d];
        }), ox + (xoff + o.cx) * k, oy + (o.dy + o.h) * k + 4);
      });
    }
    label(sc.R, sc.layR, 0, aLabR);
    label(sc.P, sc.layP, sc.offP, aLabP);

    // 中间的箭头
    g.globalAlpha = 0.28 * aIn;
    g.strokeStyle = "#e0457b"; g.lineWidth = 1.4;
    var ax = ox + (sc.layR.w + 0.75) * k, ay = oy + sc.totalH * k * 0.5;
    g.beginPath(); g.moveTo(ax - 9, ay); g.lineTo(ax + 9, ay);
    g.moveTo(ax + 4, ay - 4); g.lineTo(ax + 9, ay); g.lineTo(ax + 4, ay + 4);
    g.stroke();
    g.globalAlpha = 1;
  }

  function shade(hex, f) {
    var n = parseInt(hex.slice(1), 16);
    var r = Math.round(((n >> 16) & 255) * f), gg = Math.round(((n >> 8) & 255) * f), b = Math.round((n & 255) * f);
    return "rgb(" + r + "," + gg + "," + b + ")";
  }

  function loop(now) {
    if (!S.on) return;
    var dt = S.last ? Math.min(0.1, (now - S.last) / 1000) : 0;
    S.last = now;
    S.t += dt;
    draw();
    S.raf = requestAnimationFrame(loop);
  }

  /* 标题栏是拖拽把手：按住拖到任意位置，窗口变化时不会跑出屏幕 */
  function clampPos(el) {
    if (!el.style.left) return;                 // 还没拖过：保持 CSS 里的默认位置
    var r = el.getBoundingClientRect();
    el.style.left = AF.clamp(r.left, 4, Math.max(4, window.innerWidth - r.width - 4)) + "px";
    el.style.top = AF.clamp(r.top, 4, Math.max(4, window.innerHeight - r.height - 4)) + "px";
  }

  function dragInit(el) {
    var head = el.querySelector(".mi-h");
    var st = null;
    head.addEventListener("pointerdown", function (e) {
      if (e.button !== 0 || e.target.closest("button")) return;
      var r = el.getBoundingClientRect();
      el.style.left = r.left + "px";
      el.style.top = r.top + "px";
      el.style.bottom = "auto";
      st = { dx: e.clientX - r.left, dy: e.clientY - r.top };
      el.classList.add("drag");
      if (head.setPointerCapture) {
        try { head.setPointerCapture(e.pointerId); } catch (err) {}
      }
      e.preventDefault();
    });
    head.addEventListener("pointermove", function (e) {
      if (!st) return;
      var w = el.offsetWidth, h = el.offsetHeight;
      el.style.left = AF.clamp(e.clientX - st.dx, 4, Math.max(4, window.innerWidth - w - 4)) + "px";
      el.style.top = AF.clamp(e.clientY - st.dy, 4, Math.max(4, window.innerHeight - h - 4)) + "px";
    });
    function end(e) {
      if (!st) return;
      st = null;
      el.classList.remove("drag");
      if (head.releasePointerCapture) {
        try { head.releasePointerCapture(e.pointerId); } catch (err) {}
      }
    }
    head.addEventListener("pointerup", end);
    head.addEventListener("pointercancel", end);
    window.addEventListener("resize", function () { clampPos(el); });
  }

  function buildPanel() {
    var el = document.createElement("div");
    el.id = "micro";
    el.innerHTML = '<div class="mi-h"><b>微观过程</b><span id="mi-title"></span>' +
      '<button type="button" id="mi-close" aria-label="关闭">×</button></div>' +
      '<canvas></canvas>' +
      '<div class="mi-f"><span class="mi-eq" id="mi-eq"></span>' +
      '<button type="button" class="mi-replay" id="mi-replay">重播</button></div>';
    document.body.appendChild(el);
    S.el = el;
    S.canvas = el.querySelector("canvas");
    S.ctx = S.canvas.getContext("2d");
    $("mi-close").addEventListener("click", function () { Micro.hide(); });
    $("mi-replay").addEventListener("click", function () { S.t = 0; });
    dragInit(el);
  }

  var Micro = {
    play: function (id) {
      var sc = build(id);
      if (!sc) return;
      if (!S.el) buildPanel();
      S.scene = sc;
      S.id = id;
      S.t = 0;
      S.last = 0;
      $("mi-title").textContent = sc.rx.title;
      $("mi-eq").textContent = sc.rx.eq;
      S.el.classList.add("on");
      document.body.classList.add("micro-on");
      if (!S.on) { S.on = true; S.raf = requestAnimationFrame(loop); }
      draw();
    },
    hide: function () {
      if (!S.el) return;
      S.el.classList.remove("on");
      document.body.classList.remove("micro-on");
      S.on = false;
      if (S.raf) cancelAnimationFrame(S.raf);
      S.raf = 0;
    },
    seek: function (t) { S.t = t; draw(); },
    repaint: function () { if (S.on) draw(); },
    // 校验：原子守恒 + 映射完整
    check: function () {
      var bad = [];
      Object.keys(RX()).forEach(function (id) {
        var before = console.warn;
        console.warn = function (m) { bad.push(id + ": " + m); };
        try { build(id); } finally { console.warn = before; }
      });
      return bad;
    },
    ids: function () { return Object.keys(RX()); }
  };

  AF.Micro = Micro;
})(window.AF);
