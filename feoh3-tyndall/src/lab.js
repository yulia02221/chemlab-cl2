/* lab.js — 实验室台面与全部器材（胶体的丁达尔效应与 Fe(OH)₃ 胶体的制备） */
window.AF = window.AF || {};
(function (AF) {
  "use strict";

  /* ======================================================= 布局（唯一坐标来源） */
  // 1 场景单位 = 1 cm。台面 y = 0，主线（4 只丁达尔烧杯）在 z = 0。
  var G = {
    S: 24,            // 相邻两只对照烧杯的中心距（中间要放得下一支 13 cm 的激光笔）

    standX: -61,      // 铁圈中心 = 制备烧杯在石棉网上的位置
    standRodX: -72,   // 铁架台立杆
    baseCX: -66.0, baseW: 22, baseD: 14,
    ringR: 5.6,       // 铁圈内半径

    rowX: [-20, 4, 28, 52],   // rowX[0] 是制备烧杯的落点，其余三只是对照烧杯
    rowZ: 0,

    reagentZ: 15,     // 前排试剂瓶
    waterX: -49, fecl3X: -41,

    dropX: -26, dropZ: 16,    // 胶头滴管平放
    rodX: -26, rodZ: 23,      // 玻璃棒平放
    laserX: 20, laserZ: 16,   // 激光笔平放
    capX: -61, capZ: 11.5     // 灯帽
  };
  AF.G = G;

  var H = {
    baseTop: 1.50,     // 铁架台底座上表面
    lampY: 1.50,       // 酒精灯坐在底座上
    ringY: 13.5,       // 铁圈中心
    ringTube: 0.36,
    gauzeT: 0.20,
    beakerY: 14.06,    // 制备烧杯底 = 石棉网上表面
    rodBot: 1.50, rodTop: 42.0,
    laserY: 1.15       // 光束高度（40 mL 液层的中部），buildLab 里按真实液面重算
  };
  AF.H = H;

  var TR = 0.34;        // 玻璃导管外半径（本实验没有导管，留给通用工具）
  AF.TR = TR;

  /* ============================================================== 通用几何 */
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

  // 玻璃壳体：同一几何体渲染两遍（正面 / 背面），顺序与模板一致。
  // 闭环回转体（外壁 + 内壁）还要把内壁的正面单独拆出来画在液体之前：
  // 内底和远侧内壁都在液体后面，排在液体之后画的话，它们的环境反射会盖在液体上，
  // 把深色胶体洗成灰白。
  function shell(geo, M, frontOrder, pair, nOuter) {
    var front = new THREE.Mesh(geo, (pair && pair[0]) || M.glassFront);
    front.renderOrder = frontOrder === undefined ? 30 : frontOrder;
    var back = new THREE.Mesh(geo, (pair && pair[1]) || M.glassBack);
    back.renderOrder = 5;
    if (!nOuter || !geo.parameters || !geo.parameters.points) return [back, front];

    var P = geo.parameters.points.length;
    var src = geo.index.array, outer = [], inner = [], i, j;
    for (i = 0; i < src.length; i += 3) {
      j = Math.min(src[i] % P, src[i + 1] % P, src[i + 2] % P);
      (j < nOuter ? outer : inner).push(src[i], src[i + 1], src[i + 2]);
    }
    geo.setIndex(outer);
    var gi = new THREE.BufferGeometry();
    gi.setAttribute("position", geo.attributes.position);
    gi.setAttribute("normal", geo.attributes.normal);
    if (geo.attributes.uv) gi.setAttribute("uv", geo.attributes.uv);
    gi.setIndex(inner);
    var innerFront = new THREE.Mesh(gi, front.material);
    innerFront.renderOrder = 6;
    return [back, innerFront, front];
  }
  AF.shell = shell;

  function loop(outer, inner) {
    var l = outer.concat(inner.slice().reverse());
    l.push(outer[0]);
    return l;
  }
  AF.loopProfile = loop;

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
    g.add.apply(g, shell(geo, M, undefined, null, LAMP_OUTER.length));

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
    g.userData.target = new THREE.Vector3(G.standX, H.lampY, 0);
    g.userData.radius = 3.7;
    return g;
  };

  // 灯帽：磨砂玻璃圆顶（实拍 ref 11：哑光、几乎不透）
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

  /* ========================================================== 100 mL 烧杯
     实拍 ref 08：外径约 5.5 cm、高约 7 cm，100 mL 刻度在约 2/3 高处，
     40 mL 刻度在约 1/4 高处。内截面积约 22.9 cm²，所以 40 mL 的液层只有 1.8 cm 高。 */
  var SB_OUTER = punt(2.62, 0.00, 0.12, 6).concat([
    [2.74, 0.18], [2.82, 0.50], [2.84, 6.20], [2.90, 6.64], [2.97, 6.88], [3.00, 7.00]
  ]);
  var SB_INNER = punt(2.50, 0.26, 0.10, 6).concat([
    [2.62, 0.44], [2.68, 0.70], [2.70, 6.20], [2.74, 6.60], [2.86, 6.88], [2.94, 7.00]
  ]);
  AF.SB_OUTER = SB_OUTER;
  AF.SB_INNER = SB_INNER;
  AF.sbInnerR = function (y) { return AF.innerR(SB_INNER, y); };
  AF.sbVolumeAt = function (y) { return AF.volAt(SB_INNER, y); };
  AF.sbHeightForVolume = function (v) { return AF.heightForVol(SB_INNER, v); };
  AF.SB_H = 7.00;
  AF.SB_BOTTOM_Y = 0.26;      // 内底最低处（靠壁的一圈）
  AF.SB_DOME_Y = SB_INNER[0][1];   // 内底中心（底略向上拱 0.1 cm）

  // 贴着内底凹心 + 内壁的液体几何体（AF.liquidGeo 会跳过凹心，这里补上）
  function sbLiquidGeo(yTop) {
    if (yTop - SB_INNER[0][1] < 0.03) return null;
    var pts = [[0.0005, SB_INNER[0][1]]], i, t;
    for (i = 1; i <= 6; i++) {
      t = i / 6;
      pts.push([2.50 * t, 0.26 + 0.10 * (1 - t * t)]);
    }
    for (i = profStart(SB_INNER); i < SB_INNER.length; i++) {
      var p = SB_INNER[i];
      if (p[1] <= 0.26 + 1e-3 || p[1] >= yTop - 1e-3) continue;
      pts.push([p[0], p[1]]);
    }
    pts.push([AF.innerR(SB_INNER, yTop), yTop]);
    pts.push([0.0005, yTop]);
    return AF.lathe(pts, 44);
  }
  AF.sbLiquidGeo = sbLiquidGeo;

  AF.makeSmallBeaker = function (M, opt) {
    opt = opt || {};
    var g = new THREE.Group();
    var geo = AF.lathe(loop(SB_OUTER, SB_INNER), 56);
    addSpout(geo, Math.PI / 2, 0.42, 0.34, 5.60, AF.SB_H);
    g.add.apply(g, shell(geo, M, undefined, null, SB_OUTER.length));

    // 白釉刻度 20 / 40 / 60 / 80 / 100 mL
    var marks = [], texts = [];
    for (var v = 20; v <= 100; v += 20) {
      marks.push(AF.sbHeightForVolume(v / 1000));
      texts.push(String(v));
    }
    var decal = new THREE.Mesh(
      new THREE.CylinderGeometry(2.88, 2.84, 6.2, 48, 1, true, -Math.PI * 0.24, Math.PI * 0.48),
      new THREE.MeshBasicMaterial({
        map: AF.makeBeakerMarks(marks, texts, "100 mL", 6.2), transparent: true,
        alphaTest: 0.35, depthWrite: true, side: THREE.DoubleSide, toneMapped: false
      })
    );
    decal.position.y = 3.1;
    decal.renderOrder = 32;
    decal.userData.decal = true;
    g.add(decal);

    // 液体：体积由 setVol(mL) 驱动
    var liq = new THREE.Mesh(new THREE.BufferGeometry(), opt.liqMat || M.liqClear);
    liq.renderOrder = 28;
    liq.visible = false;
    g.add(liq);
    var curY = -1;
    g.userData.setVol = function (mL) {
      var y = mL <= 0.01 ? -1 : AF.sbHeightForVolume(mL / 1000);
      if (Math.abs(y - curY) < 1e-4) return;
      curY = y;
      if (liq.geometry) liq.geometry.dispose();
      var lg = y < 0 ? null : sbLiquidGeo(y);
      liq.geometry = lg || new THREE.BufferGeometry();
      liq.visible = !!lg;
      g.userData.levelY = y;
    };
    g.userData.setVol(0);

    g.userData.pick = opt.pick || "beaker";
    g.userData.liq = liq;
    g.userData.radius = 3.0;
    return g;
  };

  /* ============================================================== 铁架台 */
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
    g.computeVertexNormals();
    return g;
  }
  AF.roundedBoxGeo = roundedBoxGeo;
  AF.BEVEL = 0.09;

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

    // 底座：黑色喷漆钢板（实拍 21×14×2，ref 13）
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
    rod.position.set(G.standRodX, H.rodBot + rodH / 2, 0);
    rod.castShadow = true;
    rod.userData.auditPart = "rod";
    g.add(rod);
    var collar = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 1.5, 24), M.chrome);
    collar.position.set(G.standRodX, H.baseTop + 0.75, 0);
    collar.castShadow = true;
    g.add(collar);

    // 十字夹（夹铁圈）：以铁圈高度为中心，两颗手拧螺丝
    var block = new THREE.Mesh(roundedBoxGeo(2.5, 2.5, 2.6, 0.3), M.iron);
    block.position.set(G.standRodX + 0.35, H.ringY - 1.3, 0);
    block.castShadow = true;
    g.add(block);
    [[-0.10, 0.85], [1.10, 0.70]].forEach(function (s) {
      var a = thumbScrew(s[1]);
      a.position.set(G.standRodX + s[0], H.ringY, 1.30);
      g.add(a);
    });

    // 横臂：立杆 → 铁圈外沿
    var ringOuter = G.ringR + H.ringTube;
    var armX0 = G.standRodX + 0.4, armX1 = G.standX - ringOuter + 0.2;
    var arm = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, armX1 - armX0, 18), M.chrome);
    arm.rotation.z = Math.PI / 2;
    arm.position.set((armX0 + armX1) / 2, H.ringY, 0);
    arm.castShadow = true;
    g.add(arm);

    // 铁圈
    var ring = new THREE.Mesh(new THREE.TorusGeometry(G.ringR, H.ringTube, 12, 72), M.iron);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(G.standX, H.ringY, 0);
    ring.castShadow = true;
    ring.userData.auditPart = "ring";
    g.add(ring);

    g.userData.pick = "stand";
    g.userData.ring = ring;
    return g;
  };

  /* ============================================================== 石棉网
     独立零件：铁丝网 + 中央白色陶土圆垫（直径约为网边长的 60%，ref 11）+ 四边折边。
     局部原点在网的下表面中心。 */
  AF.makeGauze = function (M) {
    var g = new THREE.Group();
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
    wire.position.y = 0.05;
    wire.castShadow = true;
    wire.receiveShadow = true;
    g.add(wire);

    var pad = new THREE.Mesh(new THREE.CylinderGeometry(3.90, 3.90, 0.20, 48), M.asbestos);
    pad.position.y = 0.10;
    pad.receiveShadow = true;
    g.add(pad);

    [[0, 6.3, 12.6, 0.20], [0, -6.3, 12.6, 0.20], [6.3, 0, 0.20, 12.6], [-6.3, 0, 0.20, 12.6]]
      .forEach(function (e) {
        var b = new THREE.Mesh(new THREE.BoxGeometry(e[2], 0.24, e[3]), M.steel);
        b.position.set(e[0], 0.10, e[1]);
        g.add(b);
      });

    g.userData.pick = "gauze";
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
    d.renderOrder = 33;
    d.userData.decal = true;
    return d;
  }
  AF.labelDecal = labelDecal;

  // opt.amber = true：棕色玻璃瓶（实拍 ref 07：瓶身与磨口塞同为深棕色，透光但很暗）
  AF.makeReagent = function (M, opt) {
    var g = new THREE.Group();
    var wide = !!opt.wide;
    var outer = wide ? WB_OUTER : RB_OUTER;
    var inner = wide ? WB_INNER : RB_INNER;

    if (opt.amber) {
      // 棕色玻璃：漫反射近黑，棕色来自对折射背景的吸收。整只瓶子是一个实心回转体。
      var solid = outer.concat([[0.0005, outer[outer.length - 1][1]]]);
      var wall = new THREE.Mesh(AF.lathe(solid, 48), M.amberSolid);
      wall.renderOrder = 30;
      g.add(wall);
    } else {
      g.add.apply(g, shell(AF.lathe(loop(outer, inner), 48), M, undefined, null, outer.length));
    }

    var stopProf = wide
      ? [[0.0005, 7.75], [1.62, 7.75], [1.66, 8.45], [1.80, 8.60], [2.15, 8.80], [2.15, 9.45], [1.85, 9.70], [0.0005, 9.75]]
      : [[0.0005, 9.05], [0.84, 9.05], [0.86, 9.75], [0.98, 9.90], [1.35, 10.10], [1.35, 10.75], [1.05, 11.00], [0.0005, 11.05]];
    var st = new THREE.Mesh(AF.lathe(stopProf, 36), opt.amber ? M.amberStopper : M.groundStopper);
    st.renderOrder = 31;
    g.add(st);
    g.userData.glassStopper = st;
    g.userData.stopProf = stopProf;

    // 内容物：体积由 setVol(mL) 驱动（倒走多少，液面就降多少）
    var level = opt.level;
    var body = new THREE.Mesh(AF.liquidGeo(inner, 0.30, level, 40), opt.mat);
    body.renderOrder = 28;
    g.add(body);
    var v0 = AF.volAt(inner, 0.30), curV = -1;
    g.userData.setVol = function (mL) {
      if (Math.abs(mL - curV) < 0.4) return;
      curV = mL;
      var y = AF.heightForVol(inner, v0 + Math.max(0, mL) / 1000);
      body.geometry.dispose();
      body.geometry = AF.liquidGeo(inner, 0.30, y, 40);
    };

    g.add(labelDecal(AF.makeLabelTex(opt.label), 2.275, 3.9, 4.0, 0.95));

    // 250 mL 试剂瓶：整体放大到实拍比例（直径约 5.6 cm、高约 13.8 cm）
    g.scale.setScalar(1.25);
    g.userData.pick = opt.pick;
    g.userData.radius = 2.9;
    return g;
  };

  /* ============================================================ 胶头滴管
     实拍 ref 05：红色乳胶胶头（顶 φ2.0 cm 收到 φ1.0 cm 的颈，翻边夹住约 1 cm 玻璃管），
     玻璃管长约 15 cm、外径 0.7 cm，最后 2.5 cm 渐细到 0.15 cm 的尖嘴。
     局部坐标：尖嘴在 y = 0，胶头顶在 y = 17.1。 */
  var DROP_OUTER = [
    [0.075, 0.00], [0.10, 0.60], [0.20, 1.50], [0.35, 2.50], [0.35, 15.00]
  ];
  var DROP_INNER = [
    [0.045, 0.00], [0.07, 0.60], [0.15, 1.50], [0.28, 2.50], [0.28, 15.00]
  ];
  var BULB_PROF = [
    [0.0005, 13.90], [0.56, 13.90], [0.63, 14.08], [0.63, 14.92], [0.52, 15.10],
    [0.50, 15.40], [0.62, 15.80], [0.86, 16.22], [0.98, 16.60], [0.92, 16.90],
    [0.60, 17.06], [0.0005, 17.10]
  ];
  AF.DROP_INNER = DROP_INNER;
  AF.DROP_LEN = 17.10;
  AF.DROP_TIP_R = 0.075;

  AF.makeDropper = function (M) {
    var g = new THREE.Group();
    var tube = new THREE.Mesh(AF.lathe(loop(DROP_OUTER, DROP_INNER), 28), M.tubeGlass);
    tube.renderOrder = 30;
    g.add(tube);

    var bulb = new THREE.Mesh(AF.lathe(BULB_PROF, 36), M.bulb);
    bulb.castShadow = true;
    g.add(bulb);

    // 管内液体：吸多少由 setLevel(0..1) 决定，满管到 y = 12.5
    var liq = new THREE.Mesh(new THREE.BufferGeometry(), M.liqFeCl3);
    liq.renderOrder = 28;
    liq.visible = false;
    g.add(liq);
    var cur = -1;
    g.userData.setLevel = function (k) {
      k = AF.clamp(k, 0, 1);
      if (Math.abs(k - cur) < 0.004) return;
      cur = k;
      if (liq.geometry) liq.geometry.dispose();
      var lg = k < 0.02 ? null : AF.liquidGeo(DROP_INNER, 0.02, 0.02 + k * 12.4, 20);
      liq.geometry = lg || new THREE.BufferGeometry();
      liq.visible = !!lg;
    };
    g.userData.setLevel(0);

    g.userData.pick = "dropper";
    g.userData.liq = liq;
    g.userData.tip = new THREE.Vector3(0, 0, 0);
    g.userData.radius = 1.0;
    return g;
  };

  /* ============================================================== 玻璃棒
     实拍 ref 09：实心 φ6 mm，两端熔圆，长 200 mm。局部 y = 0 → 20。 */
  AF.ROD_LEN = 20;
  AF.makeGlassRod = function (M) {
    var g = new THREE.Group();
    var geo = AF.lathe([
      [0.0005, 0.00], [0.20, 0.05], [0.28, 0.16], [0.30, 0.36],
      [0.30, 19.64], [0.28, 19.84], [0.20, 19.95], [0.0005, 20.00]
    ], 24);
    var m = new THREE.Mesh(geo, M.rodGlass);
    m.renderOrder = 31;
    m.castShadow = true;
    g.add(m);
    g.userData.pick = "rod";
    g.userData.radius = 0.3;
    return g;
  };

  /* ============================================================== 激光笔
     实拍 ref 06：笔式银色金属笔身 φ1.3 cm × 13 cm，前端 1.5 cm 是略深的一段，
     靠近出光口有一圈黄黑警示环，出光口是内凹的小孔，侧面有按键和笔夹。
     局部坐标：出光口在原点，光束沿 -y 射出，笔身沿 +y 到 13 cm。
     要让它水平指向 +x，把 rotation.z 设为 π/2。 */
  AF.LASER_LEN = 13.0;
  AF.LASER_R = 0.65;
  AF.makeLaser = function (M) {
    var g = new THREE.Group();
    var R = AF.LASER_R;

    var front = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 1.50, 28), M.laserDark);
    front.position.y = 0.75;
    front.castShadow = true;
    g.add(front);

    var band = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.012, R + 0.012, 0.62, 28, 1, true), M.laserBand);
    band.position.y = 1.81;
    g.add(band);

    var body = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 10.70, 28), M.chrome);
    body.position.y = 2.12 + 5.35;
    body.castShadow = true;
    g.add(body);

    var tail = new THREE.Mesh(new THREE.CylinderGeometry(R - 0.06, R, 0.30, 28), M.laserDark);
    tail.position.y = 12.95;
    g.add(tail);

    // 出光口：内凹的小孔（暗色环 + 更暗的孔底）
    var rim = new THREE.Mesh(new THREE.RingGeometry(0.13, R - 0.06, 28), M.laserDark);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.004;
    g.add(rim);
    var hole = new THREE.Mesh(new THREE.CircleGeometry(0.13, 20),
      new THREE.MeshBasicMaterial({ color: 0x050505 }));
    hole.rotation.x = Math.PI / 2;
    hole.position.y = 0.006;
    g.add(hole);

    // 侧面按键（局部 +x，装到世界里就是朝上）
    var btn = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.16, 18), M.laserButton);
    btn.rotation.z = -Math.PI / 2;
    btn.position.set(R + 0.05, 6.40, 0);
    g.add(btn);

    // 笔夹
    var clip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 4.20, 0.34), M.chrome);
    clip.position.set(R + 0.10, 9.90, 0);
    g.add(clip);
    var clipFoot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.40, 0.34), M.chrome);
    clipFoot.position.set(R + 0.05, 12.10, 0);
    g.add(clipFoot);

    g.userData.pick = "laser";
    g.userData.btn = btn;
    g.userData.aperture = new THREE.Vector3(0, 0, 0);
    g.userData.dir = new THREE.Vector3(0, -1, 0);
    g.userData.radius = R;
    return g;
  };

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
      color: AF.lin(0x3d4247), metalness: 0.80, roughness: 0.52, envMapIntensity: 0.14
    });
    var handle1 = new THREE.Mesh(new THREE.BoxGeometry(9, 0.7, 0.7), handleMat);
    handle1.position.set(-13, -40, 31.2);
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

    var gauze = AF.makeGauze(M);
    gauze.position.set(G.standX, H.ringY + H.ringTube, 0);
    root.add(gauze);

    var lamp = AF.makeLamp(M);
    lamp.position.copy(lamp.userData.target);
    root.add(lamp);

    var lampCap = AF.makeLampCap(M);
    lampCap.position.set(G.capX, 0, G.capZ);
    root.add(lampCap);

    // 制备烧杯：先坐在石棉网上，做完实验再端到 rowX[0]
    var prep = AF.makeSmallBeaker(M, { pick: "prep", liqMat: M.liqPrep });
    prep.position.set(G.standX, H.beakerY, 0);
    prep.userData.target = prep.position.clone();
    root.add(prep);

    // 三只对照烧杯：NaCl 溶液 / CuSO₄ 溶液 / 蒸馏水，各 40 mL
    var cmpMat = [M.liqNaCl, M.liqCuSO4, M.liqNaCl];
    var cmpPick = ["nacl", "cuso4", "water"];
    var cmp = [];
    for (var i = 1; i < G.rowX.length; i++) {
      var b = AF.makeSmallBeaker(M, { pick: cmpPick[i - 1], liqMat: cmpMat[i - 1] });
      b.position.set(G.rowX[i], 0, G.rowZ);
      b.userData.target = b.position.clone();
      b.userData.setVol(40);
      root.add(b);
      cmp.push(b);
    }
    // 光束高度：40 mL 液层的中部
    var lv = AF.sbHeightForVolume(0.040);
    H.laserY = (AF.SB_BOTTOM_Y + lv) / 2;
    AF.SB_LEVEL_40 = lv;

    var dw = AF.makeReagent(M, {
      pick: "dw", wide: false, level: 6.6, mat: M.liqClear,
      label: { title: "蒸馏水", formula: "H₂O", sub: "分析纯  125 mL", size: 88, fsize: 42, ssize: 28 }
    });
    dw.position.set(G.waterX, 0, G.reagentZ);
    dw.rotation.y = 0.12;
    root.add(dw);

    var fecl3 = AF.makeReagent(M, {
      pick: "fecl3", wide: false, level: 6.2, mat: M.liqFeCl3Solid, amber: true,
      label: { title: "氯化铁", formula: "FeCl₃ 饱和溶液", sub: "分析纯  125 mL", size: 84, fsize: 34, ssize: 28, band: "#b3124e" }
    });
    fecl3.position.set(G.fecl3X, 0, G.reagentZ);
    fecl3.rotation.y = 0.12;
    root.add(fecl3);

    var dropper = AF.makeDropper(M);
    dropper.position.set(G.dropX, AF.DROP_TIP_R + 0.02, G.dropZ);
    dropper.rotation.z = -Math.PI / 2;      // 平放，尖嘴朝 +x
    dropper.userData.home = dropper.position.clone();
    dropper.userData.homeRot = dropper.rotation.clone();
    root.add(dropper);

    var rod = AF.makeGlassRod(M);
    rod.position.set(G.rodX, 0.30, G.rodZ);
    rod.rotation.z = -Math.PI / 2;
    rod.userData.home = rod.position.clone();
    rod.userData.homeRot = rod.rotation.clone();
    root.add(rod);

    var laser = AF.makeLaser(M);
    laser.position.set(G.laserX, AF.LASER_R, G.laserZ);
    laser.rotation.z = Math.PI / 2;         // 平放，出光口朝 +x
    laser.userData.home = laser.position.clone();
    laser.userData.homeRot = laser.rotation.clone();
    root.add(laser);

    /* ---------------------------------------------------------- 接触阴影
       只放不会移动的东西；会被拿起来的（滴管、玻璃棒、激光笔、灯帽、试剂瓶）
       以及会端下铁架台的制备烧杯，由 vfx.js 建可跟随的影子。 */
    var shadows = [
      [G.rowX[1], 3.6, 0, 0.52], [G.rowX[2], 3.6, 0, 0.52], [G.rowX[3], 3.6, 0, 0.52]
    ];
    shadows.forEach(function (s) {
      var sh = AF.contactShadow(s[1], s[1], s[3]);
      sh.position.set(s[0], 0.012, s[2]);
      root.add(sh);
    });
    // 铁架台底座下的整块阴影
    var bs = AF.contactShadow(G.baseW * 0.72, G.baseD * 0.78, 0.5);
    bs.position.set(G.baseCX, 0.010, 0);
    root.add(bs);

    /* ---------------------------------------------------------- 折射背景要隐藏的玻璃 */
    var refractHide = [];
    root.traverse(function (o) {
      if (!o.isMesh) return;
      // 贴在外壁上的标签 / 刻度：它们在玻璃的前面，不能进折射背景，
      // 否则器壁会把标签再"折射"一遍，边缘出现梳齿状条纹。
      if (o.userData.decal) { refractHide.push(o); return; }
      if (o.material === M.glassFront || o.material === M.glassBack ||
          o.material === M.tubeGlass || o.material === M.thickGlass ||
          o.material === M.rodGlass || o.material === M.groundStopper ||
          o.material === M.amberSolid) {
        refractHide.push(o);
      }
    });

    return {
      root: root,
      stand: stand, gauze: gauze, lamp: lamp, lampCap: lampCap,
      prep: prep, nacl: cmp[0], cuso4: cmp[1], water: cmp[2],
      dw: dw, fecl3: fecl3, dropper: dropper, rod: rod, laser: laser,
      gasPaths: [],
      refractHide: refractHide
    };
  };

})(window.AF);
