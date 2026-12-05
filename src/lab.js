/* lab.js — 实验室台面与全部器材（氯气的实验室制备与性质验证） */
window.AF = window.AF || {};
(function (AF) {
  "use strict";

  /* ======================================================= 布局（唯一坐标来源） */
  // 主线（气路）全部在 z = 0，相邻器材中心距严格相等（S = 19）
  var G = {
    S: 19,
    flaskX: -47.5,     // 圆底烧瓶（发生装置）
    wash1X: -28.5,     // 洗气瓶① 饱和食盐水
    wash2X: -9.5,      // 洗气瓶② 浓硫酸
    collectX: 9.5,     // 集气瓶（向上排空气法）
    propX: 28.5,       // 性质验证瓶
    tailX: 47.5,       // 尾气吸收烧杯 + 倒扣漏斗

    rodX: -58.5,       // 铁架台立杆
    baseCX: -52.0, baseW: 22, baseD: 14,

    reagentZ: 13,      // 前排试剂瓶（放在主线相邻两瓶之间的空档里，不挡导管）
    hclX: -19.0,
    mno2X: 0.0,

    frontZ: 16,        // 前排表面皿
    dishX: 28.5
  };
  AF.G = G;

  // 竖直方向的关键高度
  var H = {
    baseTop: 1.50,     // 铁架台底座上表面（实拍底座厚约 2 cm，ref 13）
    lampY: 1.50,       // 酒精灯坐在底座上
    ringY: 13.5,       // 铁圈中心
    ringTube: 0.36,
    gauzeT: 0.20,
    flaskY: 14.06,     // 烧瓶球底 = 石棉网上表面
    rimY: 32.00,       // 烧瓶口平面
    stopperY: 29.80,   // 瓶塞下端
    sepY: 28.60,       // 分液漏斗尖嘴下端
    tubeY: 15.8,       // 气路玻璃导管水平段高度（全线统一）
    clampY: 27.00,     // 铁夹夹瓶颈的高度
    rodBot: 1.50, rodTop: 56.5
  };
  AF.H = H;

  var TR = 0.34;        // 玻璃导管外半径
  AF.TR = TR;

  /* ============================================================== 通用几何 */
  function shoulder(r0, y0, rEnd, R, CY, steps) {
    var th = Math.asin(Math.min(1, rEnd / R));
    var yEnd = CY - R * Math.cos(th);
    var slope = Math.tan(th);
    var L = Math.hypot(rEnd - r0, yEnd - y0) * 1.05;
    var dl = Math.hypot(1, slope);
    var m0r = 0, m0y = L;
    var m1r = L / dl, m1y = L * slope / dl;
    var pts = [];
    for (var i = 0; i <= steps; i++) {
      var t = i / steps, t2 = t * t, t3 = t2 * t;
      var h00 = 2 * t3 - 3 * t2 + 1, h10 = t3 - 2 * t2 + t;
      var h01 = -2 * t3 + 3 * t2, h11 = t3 - t2;
      pts.push([
        h00 * r0 + h10 * m0r + h01 * rEnd + h11 * m1r,
        h00 * y0 + h10 * m0y + h01 * yEnd + h11 * m1y
      ]);
    }
    return { pts: pts, th: th };
  }

  function sphereArc(R, CY, th0, steps) {
    var pts = [];
    for (var i = 1; i <= steps; i++) {
      var th = th0 + (Math.PI - th0) * (i / steps);
      pts.push([Math.max(0.0005, R * Math.sin(th)), CY - R * Math.cos(th)]);
    }
    return pts;
  }

  // 瓶底凹心（真实玻璃器皿底部的"凹底"）：中心比边缘高 depth，边缘落在 yEdge。
  // 没有凹心的平底在 20° 俯视角下会整片镜面反射环境里的条灯，看起来像刷了白漆。
  function punt(rEdge, yEdge, depth, n) {
    var pts = [];
    for (var i = 0; i <= n; i++) {
      var t = i / n;
      pts.push([i === 0 ? 0.0005 : rEdge * t, yEdge + depth * (1 - t * t)]);
    }
    return pts;
  }
  AF.punt = punt;

  // 轮廓开头可能有一小段凹心（y 递减），先跳到 y 开始上升的位置
  function profStart(prof) {
    var s = 0;
    while (s < prof.length - 1 && prof[s + 1][1] <= prof[s][1]) s++;
    return s;
  }

  // 轮廓（y 升序）上任意高度的内半径
  AF.innerR = function (prof, y) {
    var s = profStart(prof);
    if (y <= prof[s][1]) return prof[s][0];
    for (var i = s + 1; i < prof.length; i++) {
      if (y <= prof[i][1]) {
        var a = prof[i - 1], b = prof[i];
        var t = (y - a[1]) / Math.max(1e-6, b[1] - a[1]);
        return a[0] + (b[0] - a[0]) * t;
      }
    }
    return prof[prof.length - 1][0];
  };

  // 从底部到 y 的容积（升），按圆台逐段累加
  AF.volAt = function (prof, y) {
    var v = 0, prev = null;
    for (var i = profStart(prof); i < prof.length; i++) {
      var p = prof[i];
      if (p[1] >= y) {
        if (prev) {
          var r = AF.innerR(prof, y);
          v += Math.PI * (y - prev[1]) * (prev[0] * prev[0] + prev[0] * r + r * r) / 3000;
        }
        return v;
      }
      if (prev) {
        v += Math.PI * (p[1] - prev[1]) * (prev[0] * prev[0] + prev[0] * p[0] + p[0] * p[0]) / 3000;
      }
      prev = p;
    }
    return v;
  };

  AF.heightForVol = function (prof, v) {
    var s = profStart(prof);
    var lo = prof[s][1], hi = prof[prof.length - 1][1], mid, i;
    for (i = 0; i < 40; i++) {
      mid = (lo + hi) / 2;
      if (AF.volAt(prof, mid) < v) lo = mid; else hi = mid;
    }
    return (lo + hi) / 2;
  };

  // 内壁轮廓在 [y0, y1] 之间截出的液体几何体（带底面和液面）
  AF.liquidGeo = function (prof, y0, y1, seg) {
    if (y1 - y0 < 0.02) return null;
    var pts = [[0.0005, y0], [AF.innerR(prof, y0), y0]];
    for (var i = profStart(prof); i < prof.length; i++) {
      var p = prof[i];
      if (p[1] <= y0 + 1e-3 || p[1] >= y1 - 1e-3) continue;
      pts.push([p[0], p[1]]);
    }
    pts.push([AF.innerR(prof, y1), y1]);
    pts.push([0.0005, y1]);
    return AF.lathe(pts, seg || 56);
  };

  // 玻璃壳体：同一几何体渲染两遍（正面 / 背面），顺序与模板一致
  function shell(geo, M, frontOrder) {
    var front = new THREE.Mesh(geo, M.glassFront);
    front.renderOrder = frontOrder === undefined ? 30 : frontOrder;
    var back = new THREE.Mesh(geo, M.glassBack);
    back.renderOrder = 5;
    return [back, front];
  }
  AF.shell = shell;

  function loop(outer, inner) {
    var l = outer.concat(inner.slice().reverse());
    l.push(outer[0]);
    return l;
  }
  AF.loopProfile = loop;

  /* ============================================================ 圆底烧瓶 */
  var FL = { R: 5.25, NR: 1.70, T: 0.16, TOP: 6.4, REND: 2.35 };

  function flaskProfileInv() {
    var R = FL.R, NR = FL.NR, t = FL.T, TOP = FL.TOP;
    var th0 = Math.asin(FL.REND / R);
    var CY = TOP + 1.6 + R * Math.cos(th0);

    var outer = [
      [NR + 0.16, 0.00], [NR + 0.15, 0.20], [NR + 0.05, 0.50], [NR, 0.78], [NR, TOP]
    ];
    var shO = shoulder(NR, TOP, FL.REND, R, CY, 8);
    for (var i = 1; i < shO.pts.length; i++) outer.push(shO.pts[i]);
    outer = outer.concat(sphereArc(R, CY, shO.th, 28));

    var NR2 = NR - t, TOP2 = TOP + 0.06, R2 = R - t;
    var inner = [
      [NR2, 0.00], [NR2 + 0.02, 0.20], [NR2 + 0.07, 0.50], [NR2, 0.78], [NR2, TOP2]
    ];
    var shI = shoulder(NR2, TOP2, FL.REND - t, R2, CY, 8);
    for (i = 1; i < shI.pts.length; i++) inner.push(shI.pts[i]);
    inner = inner.concat(sphereArc(R2, CY, shI.th, 28));

    return { outer: outer, inner: inner, total: CY + R };
  }

  (function () {
    var fp = flaskProfileInv();
    var outer = fp.outer.map(function (p) { return [p[0], fp.total - p[1]]; }).reverse();
    var inner = fp.inner.map(function (p) { return [p[0], fp.total - p[1]]; }).reverse();
    AF.FLASK_OUTER = outer;
    AF.FLASK_INNER = inner;
    AF.FLASK_TOTAL = fp.total;
    AF.FLASK_BULB = { R: FL.R - FL.T, CY: FL.R, neckTop: fp.total - FL.TOP };
  })();

  AF.flaskInnerR = function (y) { return AF.innerR(AF.FLASK_INNER, y); };
  AF.flaskVolumeAt = function (y) { return AF.volAt(AF.FLASK_INNER, y); };

  AF.makeFlask = function (M) {
    var g = new THREE.Group();
    var geo = AF.lathe(loop(AF.FLASK_OUTER, AF.FLASK_INNER), 80);
    g.add.apply(g, shell(geo, M));

    // 容量刻字
    var mark = new THREE.Mesh(
      new THREE.SphereGeometry(FL.R + 0.012, 32, 16, -0.30, 0.60, Math.PI / 2 - 0.24, 0.48),
      new THREE.MeshBasicMaterial({
        map: AF.makeFlaskMark(), transparent: true, alphaTest: 0.35,
        depthWrite: false, side: THREE.DoubleSide, toneMapped: false
      })
    );
    mark.position.y = FL.R;
    mark.renderOrder = 33;
    g.add(mark);

    g.userData.pick = "flask";
    g.userData.target = new THREE.Vector3(G.flaskX, H.flaskY, 0);
    g.userData.radius = 5.3;
    return g;
  };

  /* ============================================================ 瓶口双孔塞 */
  AF.makeStopper = function (M) {
    var g = new THREE.Group();
    var L = 2.70;
    var m = new THREE.Mesh(AF.lathe([
      [0.0005, 0.00], [1.40, 0.00], [1.64, L], [0.0005, L]
    ], 56), M.stopper);
    m.castShadow = true;
    g.add(m);

    var holeMat = new THREE.MeshStandardMaterial({ color: 0x0b0a09, roughness: 1, metalness: 0 });
    [-0.74, 0.74].forEach(function (x) {
      var ring = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.05, 8, 28), holeMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(x, L + 0.006, 0);
      g.add(ring);
    });

    g.userData.pick = "stopper";
    g.userData.target = new THREE.Vector3(G.flaskX, H.stopperY, 0);
    g.userData.radius = 1.7;
    return g;
  };

  /* ============================================================== 分液漏斗 */
  var SEP_OUTER = [
    [0.0005, 0.00], [0.20, 0.00], [0.30, 0.60], [0.36, 1.20], [0.36, 7.00],
    [0.46, 7.20], [0.46, 8.60], [0.52, 8.90], [0.70, 9.60], [1.55, 11.00],
    [2.55, 12.80], [3.05, 14.60], [3.10, 16.00], [2.90, 17.40], [2.35, 18.80],
    [1.70, 20.00], [1.30, 20.80], [1.15, 21.40], [1.15, 22.90], [1.32, 23.10],
    [1.32, 23.40]
  ];
  var SEP_INNER = [
    [0.14, 0.00], [0.20, 0.60], [0.22, 1.20], [0.22, 7.00],
    [0.32, 7.20], [0.32, 8.60], [0.38, 8.90], [0.56, 9.60], [1.41, 11.00],
    [2.41, 12.80], [2.91, 14.60], [2.96, 16.00], [2.76, 17.40], [2.21, 18.80],
    [1.56, 20.00], [1.16, 20.80], [1.01, 21.40], [1.01, 23.40]
  ];
  AF.SEP_INNER = SEP_INNER;
  AF.sepInnerR = function (y) { return AF.innerR(SEP_INNER, y); };
  AF.sepVolumeAt = function (y) { return AF.volAt(SEP_INNER, y); };
  AF.SEP_COCK_Y = 7.9;      // 活塞轴线（局部）
  AF.SEP_BODY_Y0 = 8.9;     // 活塞上沿（酸液从这里开始）
  AF.SEP_MAX = 18.6;        // 加酸上限

  AF.makeSepFunnel = function (M) {
    var g = new THREE.Group();
    var geo = AF.lathe(loop(SEP_OUTER, SEP_INNER), 64);
    g.add.apply(g, shell(geo, M));

    // 磨口玻璃塞
    var st = new THREE.Mesh(AF.lathe([
      [0.0005, 22.55], [0.96, 22.55], [0.99, 23.45], [1.12, 23.62],
      [1.52, 23.80], [1.52, 24.50], [1.18, 24.76], [0.0005, 24.82]
    ], 40), M.groundStopper);
    st.renderOrder = 31;
    g.add(st);
    g.userData.glassStopper = st;

    // 活塞：玻璃筒 + 聚四氟乙烯阀芯 + 手柄
    var cock = new THREE.Group();
    cock.position.y = AF.SEP_COCK_Y;
    var barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.50, 0.50, 2.10, 24), M.thickGlass);
    barrel.rotation.z = Math.PI / 2;
    barrel.renderOrder = 31;
    cock.add(barrel);

    var plug = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 3.00, 20), M.ptfe);
    plug.rotation.z = Math.PI / 2;
    plug.position.x = -0.18;
    plug.castShadow = true;
    cock.add(plug);

    var nut = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.32, 20), M.ptfe);
    nut.rotation.z = Math.PI / 2;
    nut.position.x = 1.28;
    cock.add(nut);

    // 手柄：实拍为红色（ref 05）。关闭时竖直（垂直于液路），打开时转 90° 放平
    var handle = new THREE.Mesh(new THREE.BoxGeometry(0.20, 1.70, 0.44), M.redPlastic);
    handle.position.x = -1.72;
    handle.castShadow = true;
    cock.add(handle);
    g.add(cock);

    g.userData.pick = "sep";
    g.userData.cock = cock;
    g.userData.handle = handle;
    g.userData.open = 0;
    g.userData.target = new THREE.Vector3(G.flaskX - 0.74, H.sepY, 0);
    g.userData.radius = 3.2;
    return g;
  };

  /* ================================================================ 酒精灯 */
  var LAMP_OUTER = [
    [0.0005, 0.00], [2.95, 0.02], [3.35, 0.30], [3.60, 1.20], [3.62, 2.60],
    [3.45, 4.10], [2.95, 5.30], [2.10, 6.10], [1.55, 6.45], [1.42, 6.75],
    [1.42, 7.10], [1.56, 7.22], [1.56, 7.36]
  ];
  var LAMP_INNER = [
    [0.0005, 0.32], [2.85, 0.35], [3.25, 0.62], [3.46, 1.25], [3.48, 2.60],
    [3.32, 4.05], [2.85, 5.20], [2.02, 5.98], [1.28, 6.38], [1.28, 7.36]
  ];
  AF.LAMP_INNER = LAMP_INNER;
  AF.LAMP_WICK_Y = 8.55;      // 火焰根部（局部）

  AF.makeLamp = function (M) {
    var g = new THREE.Group();
    var geo = AF.lathe(loop(LAMP_OUTER, LAMP_INNER), 56);
    g.add.apply(g, shell(geo, M));

    // 灯内酒精
    var alc = new THREE.Mesh(AF.liquidGeo(LAMP_INNER, 0.32, 3.70, 48), M.liqAlcohol);
    alc.renderOrder = 28;
    g.add(alc);

    // 瓷芯管（带一圈翻边压在灯口上）
    var holder = new THREE.Mesh(AF.lathe([
      [0.0005, 0.00], [1.14, 0.00], [1.14, 0.20], [0.80, 0.34],
      [0.72, 0.60], [0.72, 1.10], [0.86, 1.24], [0.86, 1.38], [0.0005, 1.38]
    ], 36), M.porcelain);
    holder.position.y = 6.92;
    holder.castShadow = true;
    g.add(holder);

    // 灯芯
    var wick = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.22, 1.30, 14), M.wick);
    wick.position.y = 8.05;
    g.add(wick);

    // 火焰（默认熄灭）
    var flame = AF.makeFlame(3.70, 0.92);
    flame.position.y = AF.LAMP_WICK_Y;
    flame.visible = false;
    g.add(flame);
    var core = AF.makeFlame(2.10, 0.42, { lo: 0.0, hi: 0.42, opacity: 0.42 });
    core.position.y = AF.LAMP_WICK_Y + 0.05;
    core.visible = false;
    g.add(core);

    g.userData.pick = "lamp";
    g.userData.flame = flame;
    g.userData.core = core;
    g.userData.target = new THREE.Vector3(G.flaskX, H.lampY, 0);
    g.userData.radius = 3.7;
    return g;
  };

  // 灯帽（放在台面上）
  AF.makeLampCap = function (M) {
    var g = new THREE.Group();
    var geo = AF.lathe([
      [0.0005, 0.00], [1.52, 0.00], [1.62, 0.12], [1.62, 1.70],
      [1.48, 1.86], [0.0005, 1.88]
    ], 36);
    g.add.apply(g, shell(geo, M));
    g.userData.pick = "lampcap";
    return g;
  };

  /* ================================================================ 洗气瓶 */
  var WASH_OUTER = punt(3.10, 0.00, 0.26, 8).concat([
    [3.42, 0.22], [3.52, 0.70], [3.52, 9.20],
    [3.30, 10.00], [2.50, 10.70], [1.82, 11.10], [1.82, 12.70], [2.05, 12.85],
    [2.05, 13.20]
  ]);
  var WASH_INNER = punt(3.00, 0.30, 0.24, 8).concat([
    [3.28, 0.52], [3.36, 0.78], [3.36, 9.20],
    [3.15, 9.95], [2.38, 10.62], [1.70, 11.05], [1.70, 13.20]
  ]);
  AF.WASH_INNER = WASH_INNER;
  AF.washInnerR = function (y) { return AF.innerR(WASH_INNER, y); };
  AF.WASH_STOP_Y = 11.10;
  AF.WASH_STOP_H = 2.85;
  AF.WASH_HOLE = 0.88;

  // opt.screen = true：玻璃上的白釉丝印（透明底），而不是贴纸标签
  function labelDecal(tex, r, h, y, span, opt) {
    opt = opt || {};
    var mat = opt.screen
      ? new THREE.MeshBasicMaterial({
          map: tex, transparent: true, alphaTest: 0.35,
          depthWrite: false, side: THREE.DoubleSide, toneMapped: false
        })
      : new THREE.MeshStandardMaterial({
          map: tex, roughness: 0.88, metalness: 0, side: THREE.DoubleSide,
          envMapIntensity: 0.25
        });
    var d = new THREE.Mesh(
      new THREE.CylinderGeometry(r, r, h, 48, 1, true, -span / 2, span), mat);
    d.position.y = y;
    d.renderOrder = opt.screen ? 33 : 33;
    return d;
  }
  AF.labelDecal = labelDecal;

  AF.makeWashBottle = function (M, opt) {
    opt = opt || {};
    var g = new THREE.Group();
    var geo = AF.lathe(loop(WASH_OUTER, WASH_INNER), 64);
    g.add.apply(g, shell(geo, M));

    // 双孔塞：截顶圆锥胶塞，下半截在瓶颈里，上端只高出瓶口一点（refs 01/02/07/15）
    var st = new THREE.Mesh(AF.lathe([
      [0.0005, 0.00], [1.54, 0.00], [1.76, 2.55], [1.76, AF.WASH_STOP_H - 0.07],
      [1.70, AF.WASH_STOP_H], [0.0005, AF.WASH_STOP_H]
    ], 48), M.stopper);
    st.position.y = AF.WASH_STOP_Y;
    st.castShadow = true;
    g.add(st);

    var holeMat = new THREE.MeshStandardMaterial({ color: 0x0b0a09, roughness: 1, metalness: 0 });
    [-AF.WASH_HOLE, AF.WASH_HOLE].forEach(function (x) {
      var ring = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.05, 8, 24), holeMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(x, AF.WASH_STOP_Y + AF.WASH_STOP_H + 0.006, 0);
      g.add(ring);
    });

    // 长进气管（插到近瓶底）+ 短出气管
    var hy = H.tubeY;
    var inGeo = AF.pipe([[-AF.WASH_HOLE, 1.30, 0], [-AF.WASH_HOLE, hy, 0], [-5.6, hy, 0]], TR, 1.15, 18);
    var inMesh = new THREE.Mesh(inGeo, M.pipe);
    inMesh.renderOrder = 31;
    g.add(inMesh);
    var outGeo = AF.pipe([[AF.WASH_HOLE, 10.60, 0], [AF.WASH_HOLE, hy, 0], [5.6, hy, 0]], TR, 1.15, 18);
    var outMesh = new THREE.Mesh(outGeo, M.pipe);
    outMesh.renderOrder = 31;
    g.add(outMesh);

    if (opt.label) {
      // 标签往右偏一点：长进气管和它冒出的气泡在左边，不能被标签挡住
      var lb = labelDecal(AF.makeLabelTex(opt.label), 3.535, 3.1, 5.0, 1.05);
      lb.rotation.y = 0.42;
      g.add(lb);
    }

    g.userData.pick = opt.pick || "wash1";
    g.userData.inlet = new THREE.Vector3(-5.6, hy, 0);
    g.userData.outlet = new THREE.Vector3(5.6, hy, 0);
    g.userData.tipY = 1.30;
    g.userData.radius = 3.6;
    g.userData.gasPaths = [
      { pts: [[-AF.WASH_HOLE, 1.30, 0], [-AF.WASH_HOLE, hy, 0], [-5.6, hy, 0]], src: opt.srcIn || "flow" },
      { pts: [[AF.WASH_HOLE, 10.60, 0], [AF.WASH_HOLE, hy, 0], [5.6, hy, 0]], src: opt.srcOut || "wash1" }
    ];
    return g;
  };

  /* ================================================== 集气瓶 / 性质验证瓶 */
  var COL_OUTER = punt(3.30, 0.00, 0.26, 8).concat([
    [3.62, 0.22], [3.72, 0.70], [3.72, 9.60],
    [3.55, 10.30], [3.20, 10.80], [3.02, 11.10], [3.02, 12.10], [3.28, 12.25],
    [3.28, 12.60]
  ]);
  var COL_INNER = punt(3.20, 0.30, 0.24, 8).concat([
    [3.48, 0.52], [3.56, 0.78], [3.56, 9.60],
    [3.40, 10.25], [3.06, 10.72], [2.86, 11.05], [2.86, 12.60]
  ]);
  AF.COL_INNER = COL_INNER;
  AF.COL_OUTER = COL_OUTER;
  AF.colInnerR = function (y) { return AF.innerR(COL_INNER, y); };
  AF.COL_STOP_Y = 11.10;
  AF.COL_STOP_H = 2.25;
  AF.COL_HOLE = 1.10;
  AF.COL_TOP = 12.60;

  AF.makeColBottle = function (M, opt) {
    opt = opt || {};
    var g = new THREE.Group();
    var geo = AF.lathe(loop(COL_OUTER, COL_INNER), 64);
    g.add.apply(g, shell(geo, M));

    var st = new THREE.Mesh(AF.lathe([
      [0.0005, 0.00], [2.74, 0.00], [2.96, 1.95], [2.96, AF.COL_STOP_H - 0.07],
      [2.89, AF.COL_STOP_H], [0.0005, AF.COL_STOP_H]
    ], 48), M.stopper);
    st.position.y = AF.COL_STOP_Y;
    st.castShadow = true;
    g.add(st);

    var holeMat = new THREE.MeshStandardMaterial({ color: 0x0b0a09, roughness: 1, metalness: 0 });
    [-AF.COL_HOLE, AF.COL_HOLE].forEach(function (x) {
      var ring = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.05, 8, 24), holeMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(x, AF.COL_STOP_Y + AF.COL_STOP_H + 0.006, 0);
      g.add(ring);
    });

    var hy = H.tubeY;
    var inMesh = new THREE.Mesh(AF.pipe(
      [[-AF.COL_HOLE, 1.30, 0], [-AF.COL_HOLE, hy, 0], [-5.8, hy, 0]], TR, 1.15, 18), M.pipe);
    inMesh.renderOrder = 31;
    g.add(inMesh);
    var outMesh = new THREE.Mesh(AF.pipe(
      [[AF.COL_HOLE, 10.80, 0], [AF.COL_HOLE, hy, 0], [5.8, hy, 0]], TR, 1.15, 18), M.pipe);
    outMesh.renderOrder = 31;
    g.add(outMesh);

    g.userData.pick = opt.pick || "collect";
    g.userData.inlet = new THREE.Vector3(-5.8, hy, 0);
    g.userData.outlet = new THREE.Vector3(5.8, hy, 0);
    g.userData.tipY = 1.30;
    g.userData.radius = 3.8;
    g.userData.gasPaths = [
      { pts: [[-AF.COL_HOLE, 1.30, 0], [-AF.COL_HOLE, hy, 0], [-5.8, hy, 0]], src: opt.srcIn || "wash2" },
      { pts: [[AF.COL_HOLE, 10.80, 0], [AF.COL_HOLE, hy, 0], [5.8, hy, 0]], src: opt.srcOut || "collect" }
    ];
    return g;
  };

  /* ============================================================ 尾气烧杯 */
  var BK_OUTER = punt(3.60, 0.00, 0.22, 8).concat([
    [3.74, 0.24], [3.78, 0.80], [3.86, 8.90], [3.90, 9.40], [3.99, 9.62]
  ]);
  var BK_INNER = punt(3.50, 0.30, 0.20, 8).concat([
    [3.62, 0.58], [3.64, 0.85], [3.72, 8.90], [3.76, 9.35], [3.86, 9.62]
  ]);
  AF.BK_INNER = BK_INNER;
  AF.beakerInnerR = function (y) { return AF.innerR(BK_INNER, y); };
  AF.beakerVolumeAt = function (y) { return AF.volAt(BK_INNER, y); };
  AF.beakerHeightForVolume = function (v) { return AF.heightForVol(BK_INNER, v); };
  AF.BK_H = 9.62;

  function addSpout(geo, cx, width, depth, yFrom, yTo) {
    var pos = geo.attributes.position;
    for (var i = 0; i < pos.count; i++) {
      var x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      if (y < yFrom) continue;
      var az = Math.atan2(x, z);
      var d = Math.abs(az - cx);
      if (d > width) continue;
      var w = Math.cos((d / width) * Math.PI * 0.5);
      var f = w * w * AF.smooth(yFrom, yTo, y);
      var len = Math.sqrt(x * x + z * z);
      if (len < 0.001) continue;
      var k = (len + depth * f) / len;
      pos.setX(i, x * k);
      pos.setZ(i, z * k);
      pos.setY(i, y - depth * 0.55 * f);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  }

  AF.makeBeaker = function (M) {
    var g = new THREE.Group();
    var geo = AF.lathe(loop(BK_OUTER, BK_INNER), 64);
    addSpout(geo, Math.PI, 0.50, 0.52, 8.4, AF.BK_H);
    g.add.apply(g, shell(geo, M));

    // 白釉刻度
    var marks = [], texts = [];
    for (var v = 100; v <= 400; v += 50) {
      marks.push(AF.beakerHeightForVolume(v / 1000));
      texts.push(v % 100 === 0 ? String(v) : "");
    }
    var decal = new THREE.Mesh(
      new THREE.CylinderGeometry(3.90, 3.80, 8.6, 48, 1, true, -Math.PI * 0.26, Math.PI * 0.52),
      new THREE.MeshBasicMaterial({
        map: AF.makeBeakerMarks(marks, texts, "400 mL"), transparent: true,
        alphaTest: 0.35, depthWrite: true, side: THREE.DoubleSide, toneMapped: false
      })
    );
    decal.position.y = 4.7;
    decal.renderOrder = 32;
    g.add(decal);

    g.userData.pick = "beaker";
    g.userData.radius = 4.1;
    return g;
  };

  /* ============================================================ 倒扣漏斗 */
  var FN_OUTER = [
    [3.30, 0.00], [3.30, 0.22], [3.12, 0.60], [2.25, 1.65], [1.25, 2.95],
    [0.64, 4.05], [0.44, 4.70], [0.44, 9.20], [0.54, 9.35], [0.54, 9.55]
  ];
  var FN_INNER = [
    [3.18, 0.00], [3.18, 0.20], [3.02, 0.55], [2.16, 1.58], [1.16, 2.88],
    [0.55, 3.98], [0.32, 4.65], [0.32, 9.55]
  ];
  AF.FN_TOP = 9.55;
  AF.FN_RIM_R = 3.30;

  AF.makeFunnel = function (M) {
    var g = new THREE.Group();
    var geo = AF.lathe(loop(FN_OUTER, FN_INNER), 64);
    g.add.apply(g, shell(geo, M));
    g.userData.pick = "funnel";
    g.userData.radius = 3.3;
    return g;
  };

  /* ============================================================ 铁架台 */
  function roundedBoxGeo(w, h, d, r, seg) {
    var s = new THREE.Shape();
    var x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y);
    s.lineTo(x + w - r, y);
    s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r);
    s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h);
    s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r);
    s.quadraticCurveTo(x, y, x + r, y);
    var g = new THREE.ExtrudeGeometry(s, {
      depth: d, bevelEnabled: true, bevelThickness: 0.09, bevelSize: 0.09,
      bevelSegments: 3, curveSegments: seg || 8
    });
    g.rotateX(-Math.PI / 2);
    // 挤出后 y 占 0 → d（外加两侧各 0.09 的倒角）。不要再平移，否则整块会悬空 d/2。
    g.computeVertexNormals();
    return g;
  }
  AF.roundedBoxGeo = roundedBoxGeo;
  // 倒角让盒子的实际外形比 w/h/d 各多 0.09
  AF.BEVEL = 0.09;

  function arcPts(cx, cy, cz, R, a0, a1, n) {
    var p = [];
    for (var i = 0; i <= n; i++) {
      var a = a0 + (a1 - a0) * (i / n);
      p.push(new THREE.Vector3(cx + R * Math.cos(a), cy, cz + R * Math.sin(a)));
    }
    return p;
  }

  AF.makeStand = function (M) {
    var g = new THREE.Group();

    // 十字夹的锁紧螺丝：一字槽手拧螺丝，轴线朝前正对机位（实拍 ref 13）
    var thumbScrew = function (s) {
      var w = new THREE.Group();
      var sh = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * s, 0.22 * s, 0.70 * s, 12), M.steel);
      sh.rotation.x = Math.PI / 2;
      sh.position.z = 0.35 * s;
      w.add(sh);
      var head = new THREE.Mesh(new THREE.CylinderGeometry(0.66 * s, 0.66 * s, 0.34 * s, 22), M.steel);
      head.rotation.x = Math.PI / 2;
      head.position.z = 0.87 * s;
      head.castShadow = true;
      w.add(head);
      var slot = new THREE.Mesh(new THREE.BoxGeometry(1.12 * s, 0.13 * s, 0.05 * s), M.iron);
      slot.position.z = 1.05 * s;
      slot.rotation.z = 0.5;
      w.add(slot);
      return w;
    };
    // 每个十字夹两颗：左边夹立杆，右边夹横臂
    var screws = function (y, zFace) {
      var a = thumbScrew(0.85);
      a.position.set(G.rodX - 0.10, y, zFace);
      g.add(a);
      var b = thumbScrew(0.70);
      b.position.set(G.rodX + 1.10, y, zFace);
      g.add(b);
    };

    // 底座：黑色喷漆钢板，实拍 21×14×2（ref 13）。这里占 y 0 → H.baseTop
    var base = new THREE.Mesh(roundedBoxGeo(G.baseW, G.baseD, H.baseTop - 0.16 - AF.BEVEL, 1.7), M.iron);
    base.position.set(G.baseCX, 0, 0);
    base.castShadow = true;
    base.receiveShadow = true;
    base.userData.auditPart = "base";
    g.add(base);
    var base2 = new THREE.Mesh(roundedBoxGeo(G.baseW - 1.5, G.baseD - 1.5, 0.16 - AF.BEVEL, 1.4), M.ironEdge);
    base2.position.set(G.baseCX, H.baseTop - 0.16, 0);
    g.add(base2);

    var rodH = H.rodTop - H.rodBot;
    var rod = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, rodH, 24), M.chrome);
    rod.position.set(G.rodX, H.rodBot + rodH / 2, 0);
    rod.castShadow = true;
    rod.userData.auditPart = "rod";
    g.add(rod);
    var collar = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 1.5, 24), M.chrome);
    collar.position.set(G.rodX, H.baseTop + 0.75, 0);
    collar.castShadow = true;
    g.add(collar);

    // 十字夹（夹铁圈）：以铁圈高度为中心
    var block = new THREE.Mesh(roundedBoxGeo(2.5, 2.5, 2.6, 0.3), M.iron);
    block.position.set(G.rodX + 0.35, H.ringY - 1.3, 0);
    block.castShadow = true;
    g.add(block);
    screws(H.ringY, 1.30);

    // 横臂：立杆 → 铁圈外沿
    var ringOuter = 5.6 + H.ringTube;
    var armX0 = G.rodX + 0.4, armX1 = G.flaskX - ringOuter + 0.2;
    var arm = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, armX1 - armX0, 18), M.chrome);
    arm.rotation.z = Math.PI / 2;
    arm.position.set((armX0 + armX1) / 2, H.ringY, 0);
    arm.castShadow = true;
    g.add(arm);

    // 铁圈
    var ring = new THREE.Mesh(new THREE.TorusGeometry(5.6, H.ringTube, 12, 72), M.iron);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(G.flaskX, H.ringY, 0);
    ring.castShadow = true;
    g.add(ring);

    /* ---- 铁夹：夹住瓶颈（refs 01/02/03 都是这样固定的） ---- */
    var jawR = FL.NR + 0.30;
    var cblock = new THREE.Mesh(roundedBoxGeo(2.4, 2.4, 2.5, 0.3), M.iron);
    cblock.position.set(G.rodX + 0.35, H.clampY - 1.25, 0);
    cblock.castShadow = true;
    g.add(cblock);
    screws(H.clampY, 1.25);

    var cx1 = G.flaskX - jawR - 0.35;
    var carm = new THREE.Mesh(new THREE.CylinderGeometry(0.40, 0.40, cx1 - (G.rodX + 0.4), 18), M.chrome);
    carm.rotation.z = Math.PI / 2;
    carm.position.set((G.rodX + 0.4 + cx1) / 2, H.clampY, 0);
    carm.castShadow = true;
    g.add(carm);

    // 夹头：两片弧形爪，从横臂一端合拢抱住瓶颈。各自挂在一个以夹头螺丝为轴的组上，方便装瓶时张开
    var jawGeo = function (a0, a1) {
      return AF.sweepTube(arcPts(G.flaskX, H.clampY, 0, jawR, a0, a1, 26), 0.24, 10);
    };
    var jpx = G.flaskX - jawR - 0.35;
    var jgF = new THREE.Group();
    jgF.position.set(jpx, H.clampY, 0);
    var jawF = new THREE.Mesh(jawGeo(0.30, Math.PI - 0.05), M.iron);
    jawF.position.set(-jpx, -H.clampY, 0);
    jawF.castShadow = true;
    jgF.add(jawF);
    var jgB = new THREE.Group();
    jgB.position.set(jpx, H.clampY, 0);
    var jawB = new THREE.Mesh(jawGeo(Math.PI + 0.05, 2 * Math.PI - 0.30), M.iron);
    jawB.position.set(-jpx, -H.clampY, 0);
    jawB.castShadow = true;
    jgB.add(jawB);
    g.add(jgF, jgB);
    g.userData.jawF = jgF;
    g.userData.jawB = jgB;
    var jawScrew = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.30, 1.5, 14), M.steel);
    jawScrew.position.set(jpx, H.clampY, 0);
    g.add(jawScrew);

    // 石棉网：铁丝网 + 中间白色陶土圆垫（直径约为网边长的 60%，ref 14）+ 折边
    var gy = H.ringY + H.ringTube;
    var meshTex = AF.canvasTex(256, 256, function (c, w, h) {
      c.fillStyle = "#3d4144";
      c.fillRect(0, 0, w, h);
      c.strokeStyle = "#8b9094";
      c.lineWidth = 3;
      for (var i = 0; i <= 16; i++) {
        var p = i * w / 16;
        c.beginPath(); c.moveTo(p, 0); c.lineTo(p, h); c.stroke();
        c.beginPath(); c.moveTo(0, p); c.lineTo(w, p); c.stroke();
      }
    });
    meshTex.wrapS = meshTex.wrapT = THREE.RepeatWrapping;
    meshTex.repeat.set(2, 2);
    meshTex.encoding = THREE.sRGBEncoding;
    var wire = new THREE.Mesh(
      new THREE.BoxGeometry(12.6, 0.10, 12.6),
      new THREE.MeshStandardMaterial({
        map: meshTex, metalness: 0.75, roughness: 0.52, envMapIntensity: 0.7
      })
    );
    wire.position.set(G.flaskX, gy + 0.05, 0);
    wire.castShadow = true;
    wire.receiveShadow = true;
    g.add(wire);

    var pad = new THREE.Mesh(new THREE.CylinderGeometry(3.90, 3.90, 0.20, 48), M.asbestos);
    pad.position.set(G.flaskX, gy + 0.10, 0);
    pad.receiveShadow = true;
    g.add(pad);

    var edgeMat = M.steel;
    [[0, 6.3, 12.6, 0.20], [0, -6.3, 12.6, 0.20], [6.3, 0, 0.20, 12.6], [-6.3, 0, 0.20, 12.6]]
      .forEach(function (e) {
        var b = new THREE.Mesh(new THREE.BoxGeometry(e[2], 0.24, e[3]), edgeMat);
        b.position.set(G.flaskX + e[0], gy + 0.10, e[1]);
        g.add(b);
      });

    g.userData.pick = "stand";
    return g;
  };

  /* ============================================================== 试剂瓶 */
  var RB_OUTER = punt(2.05, 0.00, 0.20, 6).concat([
    [2.20, 0.35], [2.25, 3.00], [2.20, 7.60],
    [1.85, 8.40], [1.10, 8.95], [0.98, 9.25], [1.10, 9.60], [1.10, 10.15]
  ]);
  var RB_INNER = punt(1.95, 0.30, 0.18, 6).concat([
    [2.08, 0.60], [2.10, 3.00], [2.06, 7.60],
    [1.72, 8.30], [0.98, 8.85], [0.86, 9.20], [0.86, 10.15]
  ]);
  var WB_OUTER = punt(2.05, 0.00, 0.20, 6).concat([
    [2.20, 0.35], [2.25, 3.00], [2.20, 6.60],
    [1.95, 7.20], [1.80, 7.50], [1.80, 8.30], [1.98, 8.45], [1.98, 8.80]
  ]);
  var WB_INNER = punt(1.95, 0.30, 0.18, 6).concat([
    [2.08, 0.60], [2.10, 3.00], [2.06, 6.60],
    [1.82, 7.15], [1.66, 7.45], [1.66, 8.80]
  ]);

  AF.makeReagent = function (M, opt) {
    var g = new THREE.Group();
    var wide = !!opt.wide;
    var outer = wide ? WB_OUTER : RB_OUTER;
    var inner = wide ? WB_INNER : RB_INNER;
    var geo = AF.lathe(loop(outer, inner), 48);
    g.add.apply(g, shell(geo, M));

    var stopProf = wide
      ? [[0.0005, 7.75], [1.62, 7.75], [1.66, 8.45], [1.80, 8.60], [2.15, 8.80], [2.15, 9.45], [1.85, 9.70], [0.0005, 9.75]]
      : [[0.0005, 9.05], [0.84, 9.05], [0.86, 9.75], [0.98, 9.90], [1.35, 10.10], [1.35, 10.75], [1.05, 11.00], [0.0005, 11.05]];
    var st = new THREE.Mesh(AF.lathe(stopProf, 36), M.groundStopper);
    st.renderOrder = 31;
    g.add(st);
    g.userData.glassStopper = st;
    g.userData.stopProf = stopProf;

    // 内容物
    var level = opt.level;
    var body = new THREE.Mesh(AF.liquidGeo(inner, 0.30, level, 40), opt.mat);
    body.renderOrder = 28;
    g.add(body);

    g.add(labelDecal(AF.makeLabelTex(opt.label), 2.275, 3.9, 4.0, 0.95));

    // 250 mL 试剂瓶：整体放大到实拍比例（直径约 5.6 cm、高约 13.8 cm）
    g.scale.setScalar(1.25);
    g.userData.pick = opt.pick;
    g.userData.radius = 2.9;
    return g;
  };

  /* ====================================================== 白纸板（观察气体颜色） */
  // 实拍里集气瓶背后会立一块白纸板，黄绿色的 Cl₂ 才有东西可衬（ref 03）
  AF.makeCard = function (M, w, h) {
    var g = new THREE.Group();
    var mat = new THREE.MeshStandardMaterial({
      color: AF.lin(0xb6b5af), roughness: 0.94, metalness: 0, envMapIntensity: 0.10,
      side: THREE.DoubleSide
    });
    var back = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.06), mat);
    back.position.set(0, h / 2, 0);
    back.castShadow = true;
    back.receiveShadow = false;   // 竖直面在阴影贴图里会出条纹；白纸板要的是均匀
    g.add(back);
    // 底部的折边，让纸板能立住
    var foot = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, 3.2), mat);
    foot.position.set(0, 0.03, -1.6);
    foot.receiveShadow = true;
    g.add(foot);
    g.userData.pick = "card";
    return g;
  };

  /* ============================================================== 表面皿 */
  AF.makeDish = function (M) {
    var g = new THREE.Group();
    var geo = AF.lathe([
      [0.0005, 0.00], [1.20, 0.02], [2.60, 0.22], [3.80, 0.60], [4.55, 1.10],
      [4.64, 1.22], [4.55, 1.30], [3.70, 0.78], [2.55, 0.40], [1.15, 0.20],
      [0.0005, 0.18]
    ], 56);
    g.add.apply(g, shell(geo, M));
    g.userData.pick = "dish";
    g.userData.radius = 4.7;
    return g;
  };

  // 试纸 / 布条：一小片带厚度的纸
  AF.makeStrip = function (w, h, mat) {
    var g = new THREE.Group();
    var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.06), mat);
    m.castShadow = true;
    g.add(m);
    g.userData.mat = mat;
    return g;
  };

  /* ================================================================ 橡胶管 */
  function hoseGeo(pts, r) {
    var curve = new THREE.CatmullRomCurve3(
      pts.map(function (p) { return new THREE.Vector3(p[0], p[1], p[2]); }), false, "centripetal");
    var n = 60, out = [];
    for (var i = 0; i <= n; i++) out.push(curve.getPoint(i / n));
    return AF.sweepTube(out, r, 16);
  }

  AF.makeHose = function (M, pts) {
    var m = new THREE.Mesh(hoseGeo(pts, 0.47), M.hose);
    m.castShadow = true;
    // 画在气芯之后：气芯先画，乳胶管再盖上去，气就透在管子里
    m.renderOrder = 31;
    return m;
  };

  // 供 buildLab 生成全部橡胶管：每段连接两个器材
  AF.HOSES = [
    { a: "flask", b: "wash1", pts: [[-40.5, 34.8, 0], [-37.8, 34.4, 0], [-35.6, 31.5, 0], [-34.5, 26.5, 0], [-34.15, 21.0, 0], [-34.1, 15.8, 0]] },
    { a: "wash1", b: "wash2", pts: [[-22.9, 15.8, 0], [-19.0, 15.55, 0], [-15.1, 15.8, 0]] },
    { a: "wash2", b: "collect", pts: [[-3.9, 15.8, 0], [-0.1, 15.55, 0], [3.7, 15.8, 0]] },
    { a: "collect", b: "prop", pts: [[15.3, 15.8, 0], [19.0, 15.55, 0], [22.7, 15.8, 0]] },
    { a: "prop", b: "funnel", pts: [[34.3, 15.8, 0], [38.5, 16.1, 0], [43.5, 15.9, 0], [46.6, 14.7, 0], [47.5, 12.9, 0], [47.5, 11.2, 0]] }
  ];

  /* ================================================================ 场景装配 */
  AF.buildLab = function (scene, M) {
    var root = new THREE.Group();
    scene.add(root);

    /* ---------------------------------------------------------- 台面 */
    var benchTex = AF.makeBenchTexture();
    var topMat = M.benchTop.clone();
    topMat.map = benchTex.color;
    benchTex.color.repeat.set(3, 2);
    benchTex.rough.repeat.set(3, 2);

    var top = new THREE.Mesh(new THREE.BoxGeometry(176, 4, 92), topMat);
    top.position.set(0, -2, -6);
    top.receiveShadow = true;
    root.add(top);

    var lip = new THREE.Mesh(new THREE.BoxGeometry(176, 0.9, 1.6), M.ironEdge);
    lip.position.set(0, 0.45, 39.4);
    root.add(lip);

    var cab = new THREE.Mesh(new THREE.BoxGeometry(164, 60, 72), M.cabinet);
    cab.position.set(0, -34, -6);
    cab.receiveShadow = true;
    root.add(cab);

    var seamMat = new THREE.MeshStandardMaterial({ color: 0x1b1e21, roughness: 0.9, metalness: 0.1 });
    [-26, 0, 26].forEach(function (x) {
      var seam = new THREE.Mesh(new THREE.BoxGeometry(0.35, 56, 0.4), seamMat);
      seam.position.set(x, -34, 30.2);
      root.add(seam);
    });
    var handleMat = new THREE.MeshStandardMaterial({
      color: AF.lin(0x555b61), metalness: 0.85, roughness: 0.46, envMapIntensity: 0.30
    });
    var handle1 = new THREE.Mesh(new THREE.BoxGeometry(9, 0.7, 0.7), handleMat);
    handle1.position.set(-13, -17, 31.2);
    root.add(handle1);
    var handle2 = handle1.clone(); handle2.position.x = 13; root.add(handle2);

    // 360° 失焦实验室背景
    var backTex = AF.canvasTex(1600, 400, function (g, w, h) {
      var grd = g.createLinearGradient(0, 0, 0, h);
      grd.addColorStop(0.00, "#48545e");
      grd.addColorStop(0.35, "#39434c");
      grd.addColorStop(0.70, "#2a3138");
      grd.addColorStop(1.00, "#1c2127");
      g.fillStyle = grd;
      g.fillRect(0, 0, w, h);
      try { g.filter = "blur(13px)"; } catch (e) {}
      g.fillStyle = "rgba(160,195,220,0.55)";
      g.fillRect(w * 0.30, h * 0.14, w * 0.17, h * 0.42);
      for (var i = 0; i < 4; i++) {
        g.fillStyle = "rgba(235,244,250,0.42)";
        g.beginPath();
        g.ellipse(w * (0.33 + i * 0.13), h * 0.09, w * 0.042, h * 0.045, 0, 0, 6.283);
        g.fill();
      }
      for (var s = 0; s < 3; s++) {
        g.fillStyle = "rgba(96,108,120,0.55)";
        g.fillRect(w * 0.50, h * (0.26 + s * 0.16), w * 0.20, h * 0.018);
      }
      for (var b = 0; b < 16; b++) {
        var bx = w * (0.508 + (b % 8) * 0.025);
        var by = h * (0.26 + Math.floor(b / 8) * 0.16);
        var bh = h * (0.05 + ((b * 37) % 5) * 0.012);
        g.fillStyle = (b % 3 === 0) ? "rgba(176,124,72,0.55)" : "rgba(128,152,164,0.48)";
        g.fillRect(bx, by - bh, w * 0.012, bh);
      }
      try { g.filter = "none"; } catch (e) {}
      var vg = g.createLinearGradient(0, 0, 0, h);
      vg.addColorStop(0.00, "rgba(10,13,16,0.55)");
      vg.addColorStop(0.30, "rgba(10,13,16,0)");
      vg.addColorStop(0.72, "rgba(10,13,16,0)");
      vg.addColorStop(1.00, "rgba(10,13,16,0.85)");
      g.fillStyle = vg;
      g.fillRect(0, 0, w, h);
    });
    backTex.encoding = THREE.sRGBEncoding;
    var backdrop = new THREE.Mesh(
      new THREE.CylinderGeometry(380, 380, 700, 48, 1, true),
      new THREE.MeshBasicMaterial({ map: backTex, side: THREE.BackSide })
    );
    backdrop.position.set(0, 60, 0);
    root.add(backdrop);

    /* ---------------------------------------------------------- 器材 */
    var stand = AF.makeStand(M);
    root.add(stand);

    var flask = AF.makeFlask(M);
    flask.position.copy(flask.userData.target);
    root.add(flask);

    var stopper = AF.makeStopper(M);
    stopper.position.copy(stopper.userData.target);
    root.add(stopper);

    var sep = AF.makeSepFunnel(M);
    sep.position.copy(sep.userData.target);
    root.add(sep);

    // 分液漏斗的磨口玻璃塞：滴加时漏斗必须与大气相通，所以塞子取下来放在台面上
    var sepStopper = sep.userData.glassStopper;
    sep.remove(sepStopper);
    sepStopper.geometry = sepStopper.geometry.clone();
    sepStopper.geometry.translate(0, -22.55, 0);
    sepStopper.scale.setScalar(1);
    sepStopper.rotation.set(0, 0, Math.PI / 2);
    sepStopper.position.set(-37.6, 1.52, 11.5);
    sepStopper.userData.pick = "sepStopper";
    sepStopper.castShadow = true;
    root.add(sepStopper);

    var lamp = AF.makeLamp(M);
    lamp.position.copy(lamp.userData.target);
    root.add(lamp);

    var lampCap = AF.makeLampCap(M);
    lampCap.position.set(-37.4, 0, 3.4);
    root.add(lampCap);

    // 烧瓶内的导管（穿过右孔，弯向右侧）
    var delivery = new THREE.Group();
    var dMesh = new THREE.Mesh(AF.pipe(
      [[G.flaskX + 0.74, 27.5, 0], [G.flaskX + 0.74, 34.8, 0], [G.flaskX + 7.0, 34.8, 0]], TR, 1.15, 18),
      M.pipe);
    dMesh.renderOrder = 31;
    delivery.add(dMesh);
    delivery.userData.pick = "delivery";
    delivery.userData.target = new THREE.Vector3(0, 0, 0);
    root.add(delivery);

    var wash1 = AF.makeWashBottle(M, {
      pick: "wash1",
      label: { title: "饱和食盐水", formula: "NaCl 饱和溶液", sub: "除去 HCl 气体", size: 70, fsize: 38, ssize: 30 }
    });
    wash1.position.set(G.wash1X, 0, 0);
    wash1.userData.target = wash1.position.clone();
    root.add(wash1);

    var wash2 = AF.makeWashBottle(M, {
      pick: "wash2",
      srcIn: "wash1", srcOut: "wash2",
      label: { title: "浓硫酸", formula: "H₂SO₄  98%", sub: "干燥氯气", size: 84, fsize: 40, ssize: 32, band: "#b3124e" }
    });
    wash2.position.set(G.wash2X, 0, 0);
    wash2.userData.target = wash2.position.clone();
    root.add(wash2);

    var collect = AF.makeColBottle(M, { pick: "collect", srcIn: "wash2", srcOut: "collect" });
    collect.position.set(G.collectX, 0, 0);
    collect.userData.target = collect.position.clone();
    root.add(collect);

    // 集气瓶出气管上的三通侧口：平时用橡胶帽堵住，验满时取下帽子、把湿润淀粉-KI 试纸凑到口上
    var VENT_Y = 14.1, VENT_Z = 4.6;
    var vent = new THREE.Mesh(
      AF.pipe([[AF.COL_HOLE, VENT_Y, 0], [AF.COL_HOLE, VENT_Y, VENT_Z]], TR, 0, 18), M.pipe);
    vent.renderOrder = 31;
    collect.add(vent);
    var capGeo = new THREE.CylinderGeometry(0.50, 0.56, 1.15, 20);
    capGeo.rotateX(Math.PI / 2);
    var cap = new THREE.Mesh(capGeo, M.rubber);
    cap.position.set(AF.COL_HOLE, VENT_Y, VENT_Z + 0.28);
    cap.castShadow = true;
    cap.userData.pick = "ventcap";
    cap.userData.home = cap.position.clone();
    collect.add(cap);
    collect.userData.vent = vent;
    collect.userData.cap = cap;
    collect.userData.ventMouth = new THREE.Vector3(AF.COL_HOLE, VENT_Y, VENT_Z + 0.9);

    // 集气瓶背后的白纸板
    var card = AF.makeCard(M, 7.4, 10.6);
    card.position.set(G.collectX, 0, -4.7);
    root.add(card);

    var prop = AF.makeColBottle(M, { pick: "prop", srcIn: "collect", srcOut: "prop" });
    prop.position.set(G.propX, 0, 0);
    prop.userData.target = prop.position.clone();
    root.add(prop);

    // 性质验证瓶里悬着的四条：干燥布条、湿润布条、湿润淀粉-KI 试纸、湿润蓝色石蕊试纸
    var strips = {};
    var threadMat = new THREE.MeshStandardMaterial({
      color: AF.lin(0xd9d6cc), roughness: 0.9, metalness: 0, envMapIntensity: 0.1
    });
    function hang(x) {
      var top = AF.COL_STOP_Y + 0.05, bot = 4.90;
      var t = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, top - bot, 6), threadMat);
      t.position.set(x, (top + bot) / 2, -2.2);
      prop.add(t);
    }
    function paperMat(hex) {
      return new THREE.MeshStandardMaterial({
        color: AF.lin(hex), roughness: 0.92, metalness: 0, envMapIntensity: 0.14, side: THREE.DoubleSide
      });
    }
    function hangStrip(key, x, mat) {
      var s = AF.makeStrip(0.90, 4.3, mat);
      s.position.set(x, 2.75, -2.2);
      s.rotation.x = -0.13;
      s.userData.pick = "strip-" + key;
      prop.add(s);
      strips[key] = s;
      hang(x);
    }
    hangStrip("dry", -2.10, M.clothDry);
    hangStrip("wet", -0.70, M.clothWet);
    hangStrip("ki", 0.70, paperMat(0xf2efe4));
    hangStrip("litmus", 2.10, paperMat(0x5a6fb0));

    var beaker = AF.makeBeaker(M);
    beaker.position.set(G.tailX, 0, 0);
    beaker.userData.target = beaker.position.clone();
    root.add(beaker);

    var funnel = AF.makeFunnel(M);
    funnel.position.set(G.tailX, 1.90, 0);
    funnel.userData.target = funnel.position.clone();
    root.add(funnel);

    var dish = AF.makeDish(M);
    dish.position.set(G.dishX, 0, G.frontZ);
    root.add(dish);

    // 表面皿上备用的两条试纸：验满用的淀粉-KI 试纸（点击后移到集气瓶出口）和一条石蕊试纸
    var full = AF.makeStrip(0.90, 4.3, paperMat(0xf2efe4));
    full.position.set(G.dishX - 1.35, 0.48, G.frontZ + 0.1);
    full.rotation.set(-Math.PI / 2, 0, 0.06);
    full.userData.pick = "fulltest";
    full.userData.home = full.position.clone();
    full.userData.homeRot = full.rotation.clone();
    root.add(full);
    strips.full = full;

    var spare = AF.makeStrip(0.90, 4.3, paperMat(0x5a6fb0));
    spare.position.set(G.dishX + 1.35, 0.48, G.frontZ + 0.1);
    spare.rotation.set(-Math.PI / 2, 0, -0.06);
    spare.userData.pick = "spare";
    root.add(spare);
    strips.spare = spare;

    var hcl = AF.makeReagent(M, {
      pick: "hcl", wide: false, level: 6.5, mat: M.liqClear,
      label: { title: "浓盐酸", formula: "HCl  36%", sub: "分析纯  500 mL", size: 88, fsize: 40, ssize: 28, band: "#b3124e" }
    });
    hcl.position.set(G.hclX, 0, G.reagentZ);
    hcl.rotation.y = 0.15;
    root.add(hcl);

    var mno2 = AF.makeReagent(M, {
      pick: "mno2", wide: true, level: 4.2, mat: M.mno2,
      label: { title: "二氧化锰", formula: "MnO₂", sub: "粉末  500 g", size: 80, fsize: 44, ssize: 28 }
    });
    mno2.position.set(G.mno2X, 0, G.reagentZ);
    mno2.rotation.y = 0.15;
    root.add(mno2);

    /* ---------------------------------------------------------- 橡胶管 */
    var hoses = AF.HOSES.map(function (h) {
      var m = AF.makeHose(M, h.pts);
      m.userData.a = h.a; m.userData.b = h.b;
      root.add(m);
      return m;
    });

    /* ---------------------------------------------------------- 气路中心线 */
    // 导管里的氯气要看得见：把每一段导管的中心线交给 vfx，由它沿着画一层气芯
    var gasPaths = [];
    gasPaths.push({
      id: "delivery", obj: delivery, need: ["flask", "delivery"], src: "flow",
      pts: [[G.flaskX + 0.74, 27.5, 0], [G.flaskX + 0.74, 34.8, 0], [G.flaskX + 7.0, 34.8, 0]],
      fillet: 1.15, r: TR - 0.09
    });
    var HOSE_SRC = ["flow", "wash1", "wash2", "collect", "prop"];
    AF.HOSES.forEach(function (h, i) {
      gasPaths.push({
        id: "hose" + i, obj: hoses[i], need: [h.a, h.b], src: HOSE_SRC[i],
        pts: h.pts, fillet: 0, r: 0.29
      });
    });
    // 洗气瓶、集气瓶、性质验证瓶自己的进气管和出气管里也全是氯气
    [wash1, wash2, collect, prop].forEach(function (b) {
      (b.userData.gasPaths || []).forEach(function (gp, k) {
        gasPaths.push({
          id: b.userData.pick + (k ? "-out" : "-in"), obj: b, need: [b.userData.pick],
          src: gp.src, pts: gp.pts, fillet: 1.15, r: TR - 0.09
        });
      });
    });

    /* ---------------------------------------------------------- 接触阴影 */
    [[G.flaskX, 0, 0, 0], [G.wash1X, 4.2, 0, 0.55], [G.wash2X, 4.2, 0, 0.55],
     [G.collectX, 4.4, 0, 0.55], [G.propX, 4.4, 0, 0.55], [G.tailX, 4.6, 0, 0.55],
     [G.dishX, 5.2, G.frontZ, 0.42], [G.hclX, 3.6, G.reagentZ, 0.5], [G.mno2X, 3.6, G.reagentZ, 0.5],
     [-37.4, 2.1, 3.4, 0.4], [G.baseCX, 0, 0, 0.0]
    ].forEach(function (s) {
      if (s[3] <= 0) return;
      var sh = AF.contactShadow(s[1], s[1], s[3]);
      sh.position.set(s[0], 0.012, s[2]);
      root.add(sh);
    });
    // 铁架台底座下的整块阴影
    var bs = AF.contactShadow(G.baseW * 0.72, G.baseD * 0.78, 0.5);
    bs.position.set(G.baseCX, 0.010, 0);
    root.add(bs);
    // 白纸板底边
    var cs = AF.contactShadow(5.0, 0.9, 0.55);
    cs.position.set(G.collectX, 0.011, -4.7);
    root.add(cs);

    /* ---------------------------------------------------------- 后排：性质验证区 */
    var row2 = AF.buildRow2 ? AF.buildRow2(root, M) : null;

    /* ---------------------------------------------------------- 折射背景要隐藏的玻璃 */
    var refractHide = [];
    root.traverse(function (o) {
      if (o.isMesh && (o.material === M.glassFront || o.material === M.glassBack ||
                       o.material === M.pipe || o.material === M.thickGlass ||
                       o.material === M.groundStopper)) {
        refractHide.push(o);
      }
    });

    return {
      root: root,
      stand: stand, flask: flask, stopper: stopper, sep: sep, sepStopper: sepStopper,
      lamp: lamp, lampCap: lampCap, delivery: delivery,
      wash1: wash1, wash2: wash2, collect: collect, prop: prop,
      beaker: beaker, funnel: funnel, dish: dish, card: card,
      hcl: hcl, mno2: mno2, strips: strips, hoses: hoses,
      gasPaths: gasPaths,
      row2: row2,
      refractHide: refractHide
    };
  };

})(window.AF);
