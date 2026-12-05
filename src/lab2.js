/* lab2.js — 后排「性质验证区」：钠/铜/铁在氯气中燃烧、氢气在氯气中燃烧、氯离子检验
 *
 * 后排架在一块阶梯台上（比前排高 riserH），从前排器皿上方露出来。
 * 器材尽量复用前排的工厂：集气瓶轮廓、试剂瓶、表面皿、烧杯。
 */
window.AF = window.AF || {};
(function (AF) {
  "use strict";

  /* ============================================================ 布局（唯一坐标来源） */
  var R2 = {
    riserH: 12,                                   // 阶梯台高度：让后排从前排瓶口上方露出来
    riserCX: -5.5, riserCZ: -23.5, riserW: 113, riserD: 27,
    rowZ: -22,                                    // 后排器皿中线
    naX: -42.5, cuX: -25.5, feX: -8.5, h2X: 8.5, srcX: 25.5, rackX: 42.5,
    standOff: 6.6,                                // 小铁架台立杆在瓶子左侧的距离
    dishX: -33.5, dishZ: -14,                     // 盛钠的表面皿（放在钠瓶和铜瓶之间）
    plateZ: 5.2,                                  // 玻璃片取下后平放到瓶子前方
    waterX: -17, waterZ: -15,                     // 蒸馏水烧杯 + 两支滴管（铜、铁燃烧后加水用）
    addX: 1.3, addZ: 1.6,                         // 滴管停在瓶口时偏离瓶心的距离：避开燃烧匙的柄
    spoonRest: 14.5,                              // 燃烧匙匙底悬停高度（瓶口上方）
    spoonDrop: 13.0,                              // 降入瓶中的行程
    armY: 26.5                                    // 横臂高度；降到位后仍高出瓶口 0.9
  };
  AF.R2 = R2;

  var Y0 = R2.riserH;    // 后排台面高度

  /* ================================================================ 试管 */
  var TT_OUTER = [
    [0.0005, 0.00], [0.45, 0.05], [0.72, 0.36], [0.82, 0.85],
    [0.82, 12.60], [0.92, 12.80], [0.92, 13.00]
  ];
  var TT_INNER = [
    [0.0005, 0.12], [0.38, 0.17], [0.64, 0.46], [0.72, 0.90], [0.72, 13.00]
  ];
  AF.TT_INNER = TT_INNER;
  AF.TT_TOP = 13.00;
  AF.ttInnerR = function (y) { return AF.innerR(TT_INNER, y); };

  function makeTestTube(M, opt) {
    opt = opt || {};
    var g = new THREE.Group();
    var geo = AF.lathe(AF.loopProfile(TT_OUTER, TT_INNER), 40);
    g.add.apply(g, AF.shell(geo, M));
    if (opt.mat) {
      var liq = new THREE.Mesh(AF.liquidGeo(TT_INNER, 0.15, opt.level, 32), opt.mat);
      liq.renderOrder = 28;
      g.add(liq);
      g.userData.liquid = liq;
    }
    g.userData.pick = opt.pick;
    g.userData.radius = 1.2;
    return g;
  }
  AF.makeTestTube = makeTestTube;

  /* ================================================================ 试管架 */
  function makeRack(M, w) {
    var g = new THREE.Group();
    var base = new THREE.Mesh(AF.roundedBoxGeo(w, 4.4, 0.8 - AF.BEVEL, 0.25), M.wood);
    base.castShadow = true;
    base.receiveShadow = true;
    g.add(base);
    [-w / 2 + 0.45, w / 2 - 0.45].forEach(function (x) {
      var post = new THREE.Mesh(new THREE.BoxGeometry(0.8, 8.2, 4.0), M.wood);
      post.position.set(x, 0.8 + 4.1, 0);
      post.castShadow = true;
      g.add(post);
    });
    // 上层两条横档，中间留一道槽：试管卡在槽里
    [-1.35, 1.35].forEach(function (z) {
      var bar = new THREE.Mesh(new THREE.BoxGeometry(w - 0.9, 0.55, 0.9), M.wood);
      bar.position.set(0, 8.2, z);
      bar.castShadow = true;
      g.add(bar);
    });
    g.userData.pick = "rack";
    return g;
  }
  AF.makeRack = makeRack;

  /* ================================================================ 胶头滴管 */
  function makeDropper(M) {
    var g = new THREE.Group();
    var path = [], i;
    for (i = 0; i <= 30; i++) path.push(new THREE.Vector3(0, i / 30 * 12.5, 0));
    var body = new THREE.Mesh(AF.sweepTube(path, function (t) {
      return t < 0.16 ? AF.lerp(0.055, 0.20, t / 0.16) : 0.20;
    }, 12), M.pipe);
    body.renderOrder = 31;
    g.add(body);

    var bulb = new THREE.Mesh(AF.lathe([
      [0.0005, 0.00], [0.27, 0.00], [0.31, 0.10], [0.52, 0.75], [0.58, 1.45],
      [0.50, 2.05], [0.30, 2.45], [0.0005, 2.55]
    ], 24), M.bulb);
    bulb.position.y = 12.4;
    bulb.castShadow = true;
    g.add(bulb);

    g.userData.pick = "dropper";
    g.userData.bulb = bulb;
    g.userData.bulbHome = bulb.scale.clone();
    return g;
  }
  AF.makeDropper = makeDropper;

  /* ================================================================ 小铁架台 */
  // 立杆在瓶子左侧，横臂沿 +x 伸到瓶口正上方，夹环夹住燃烧匙的柄。
  // 十字夹 + 横臂 + 夹环装在一个可以沿立杆上下滑的组里（slide），降下时整组一起动。
  function makeMiniStand(M) {
    var g = new THREE.Group();
    var base = new THREE.Mesh(AF.roundedBoxGeo(5, 8, 1.1 - AF.BEVEL, 0.8), M.iron);
    base.castShadow = true;
    base.receiveShadow = true;
    g.add(base);

    var rodH = R2.armY + 1.6;
    var rod = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, rodH, 20), M.chrome);
    rod.position.set(0, 1.1 + rodH / 2, 0);
    rod.castShadow = true;
    g.add(rod);

    var slide = new THREE.Group();
    g.add(slide);
    g.userData.slide = slide;

    var blk = new THREE.Mesh(AF.roundedBoxGeo(1.7, 1.7, 1.8 - AF.BEVEL, 0.2), M.iron);
    blk.position.set(0.2, R2.armY - 0.9, 0);
    blk.castShadow = true;
    slide.add(blk);

    var arm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.26, R2.standOff - 0.3, 14), M.chrome);
    arm.rotation.z = Math.PI / 2;
    arm.position.set((0.3 + R2.standOff) / 2, R2.armY, 0);
    arm.castShadow = true;
    slide.add(arm);

    var ring = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.12, 8, 24), M.iron);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(R2.standOff, R2.armY, 0);
    slide.add(ring);

    g.userData.pick = "ministand";
    return g;
  }

  /* ================================================================ 燃烧匙 */
  function helix(R, turns, y0, y1, n) {
    var p = [];
    for (var i = 0; i <= n; i++) {
      var t = i / n, a = t * turns * Math.PI * 2;
      p.push(new THREE.Vector3(Math.cos(a) * R, y0 + (y1 - y0) * t, Math.sin(a) * R));
    }
    return p;
  }

  // kind: "na" | "cu" | "fe"
  function makeSpoon(M, kind) {
    var g = new THREE.Group();
    var cup = new THREE.Mesh(AF.lathe([
      [0.0005, 0.00], [0.55, 0.05], [0.90, 0.28], [0.98, 0.52],
      [0.90, 0.52], [0.82, 0.34], [0.50, 0.13], [0.0005, 0.09]
    ], 28), M.spoon);
    cup.castShadow = true;
    g.add(cup);

    // 柄：从匙底穿过夹环，一直伸到横臂上方一点
    var wireTop = R2.armY - R2.spoonRest + 0.7;
    var wire = new THREE.Mesh(AF.pipe([[0, 0.45, 0], [0, wireTop, 0]], 0.11, 0, 10), M.steel);
    wire.castShadow = true;
    g.add(wire);

    var sample = new THREE.Group();
    if (kind === "na") {
      // 绿豆大小的一块钠：切面银白，带金属光泽
      var na = new THREE.Mesh(new THREE.IcosahedronGeometry(0.36, 1), M.sodium);
      na.scale.set(1.15, 0.72, 1.0);
      na.position.y = 0.36;
      na.castShadow = true;
      sample.add(na);
    } else {
      // 铜丝 / 铁丝绕成螺旋，末端伸进匙里
      var mat = kind === "cu" ? M.copper : M.ironWire;
      var r = kind === "cu" ? 0.075 : 0.062;
      var coil = new THREE.Mesh(AF.sweepTube(helix(0.55, 3.2, 0.16, 0.78, 72), r, 8), mat);
      coil.castShadow = true;
      sample.add(coil);
      var tail = new THREE.Mesh(
        AF.pipe([[0.55, 0.78, 0], [0.30, 1.55, 0], [0.05, 2.20, 0]], r, 0.3, 8), mat);
      sample.add(tail);
    }
    g.add(sample);
    g.userData.sample = sample;
    g.userData.cup = cup;
    g.userData.pick = "spoon-" + kind;
    return g;
  }

  /* ====================================================== 敞口集气瓶（燃烧用） */
  function makeOpenBottle(M, opt) {
    var g = new THREE.Group();
    var geo = AF.lathe(AF.loopProfile(AF.COL_OUTER, AF.COL_INNER), 64);
    g.add.apply(g, AF.shell(geo, M));

    if (opt.sand) {
      // 瓶底铺一层细沙：钠熔成小球后会溅落，沙层防止瓶底炸裂
      var s = new THREE.Mesh(AF.liquidGeo(AF.COL_INNER, 0.30, 0.95, 48), M.sand);
      s.renderOrder = 28.5;
      g.add(s);
    }

    if (opt.plate !== false) {
      // 玻璃片盖住瓶口：燃烧前取下，平放到瓶子前面
      var plate = new THREE.Mesh(new THREE.CylinderGeometry(3.45, 3.45, 0.14, 48), M.thickGlass);
      plate.position.y = AF.COL_TOP + 0.07;
      plate.renderOrder = 31;
      g.add(plate);
      g.userData.plate = plate;
      g.userData.plateHome = plate.position.clone();
    }

    if (opt.label) {
      // 标签贴在瓶身上部：反应发生在瓶底（火焰、烟、溶液），不能被纸挡住
      g.add(AF.labelDecal(AF.makeLabelTex(opt.label), 3.735, 2.8, 7.9, 0.92));
    }
    g.userData.pick = opt.pick;
    g.userData.radius = 3.8;
    return g;
  }

  /* ================================================================ 装配 */
  AF.buildRow2 = function (root, M) {
    var row = { stations: {} };

    /* ---- 阶梯台 */
    var riser = new THREE.Mesh(
      AF.roundedBoxGeo(R2.riserW, R2.riserD, R2.riserH - AF.BEVEL, 0.7), M.riser);
    riser.position.set(R2.riserCX, 0, R2.riserCZ);
    riser.castShadow = true;
    riser.receiveShadow = true;
    root.add(riser);
    row.riser = riser;

    function shadow(x, z, rx, rz, k) {
      var sh = AF.contactShadow(rx, rz, k);
      sh.position.set(x, Y0 + 0.012, z);
      root.add(sh);
    }

    /* ---- 三个燃烧工位 */
    var FLAME = {
      na: { h: 2.7, r: 0.62, ramp: [0xfff6c8, 0xffe066, 0xffc21a, 0xff9a0a], opacity: 0.62 },
      cu: { h: 2.1, r: 0.56, ramp: [0xfff0d2, 0xffc98e, 0xff9a4e, 0xc8621e], opacity: 0.60 },
      fe: { h: 2.1, r: 0.56, ramp: [0xfff0d2, 0xffc98e, 0xff9a4e, 0xc8621e], opacity: 0.60 }
    };
    var LABEL = function (sub) {
      return { title: "氯气", formula: "Cl₂", sub: sub, size: 84, fsize: 44, ssize: 28, band: "#b3124e" };
    };

    function burnStation(key, x, kind, sub, withSand) {
      var bottle = makeOpenBottle(M, { pick: "burn-" + kind, sand: withSand, label: LABEL(sub) });
      bottle.position.set(x, Y0, R2.rowZ);
      root.add(bottle);

      var rig = makeMiniStand(M);
      rig.position.set(x - R2.standOff, Y0, R2.rowZ);
      root.add(rig);

      var spoon = makeSpoon(M, kind);
      spoon.position.set(R2.standOff, R2.spoonRest, 0);
      rig.userData.slide.add(spoon);

      // 火焰挂在燃烧匙上：点燃后跟着匙一起降入瓶中
      var f = FLAME[kind];
      var flame = AF.makeFlame(f.h, f.r, { ramp: f.ramp, opacity: f.opacity });
      flame.position.set(R2.standOff, R2.spoonRest + 0.45, 0);
      flame.visible = false;
      flame.renderOrder = 42;
      rig.userData.slide.add(flame);

      var light = new THREE.PointLight(kind === "na" ? 0xffc840 : 0xff9a50, 0, 24, 2.0);
      light.position.set(x, Y0 + 6.0, R2.rowZ + 0.5);
      root.add(light);

      shadow(x, R2.rowZ, 4.4, 4.4, 0.55);
      shadow(x - R2.standOff, R2.rowZ, 3.2, 4.6, 0.5);

      row[key] = { bottle: bottle, rig: rig, spoon: spoon, flame: flame, light: light, x: x };
      row.stations[kind] = new THREE.Vector3(x, Y0, R2.rowZ);
    }

    burnStation("na", R2.naX, "na", "钠燃烧用", true);
    burnStation("cu", R2.cuX, "cu", "铜丝燃烧用", false);
    burnStation("fe", R2.feX, "fe", "铁丝燃烧用", false);

    /* ---- 钠的来源：盛在煤油里的小表面皿 */
    var naDish = AF.makeDish(M);
    naDish.scale.setScalar(0.70);
    naDish.position.set(R2.dishX, Y0, R2.dishZ);
    root.add(naDish);
    // 表面皿的内壁轮廓（y 升序），煤油按它裁出来才不会和皿壁脱开
    var DISH_INNER = [
      [0.0005, 0.18], [1.15, 0.20], [2.55, 0.40], [3.70, 0.78], [4.55, 1.30]
    ];
    var kerosene = new THREE.Mesh(AF.liquidGeo(DISH_INNER, 0.20, 0.74, 40), M.liqClear);
    kerosene.renderOrder = 28;
    naDish.add(kerosene);
    for (var i = 0; i < 3; i++) {
      var nb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 1), M.sodium);
      nb.scale.set(1.1, 0.72, 0.95);
      nb.position.set(-1.1 + i * 1.1, 0.40, (i % 2 ? 0.5 : -0.4));
      nb.castShadow = true;
      naDish.add(nb);
    }
    naDish.userData.pick = "dish-na";
    shadow(R2.dishX, R2.dishZ, 3.6, 3.6, 0.45);
    row.naDish = naDish;

    /* ---- 蒸馏水烧杯 + 胶头滴管（铜、铁燃烧后加水用） */
    var water = AF.makeBeaker(M);
    water.scale.setScalar(0.62);
    water.position.set(R2.waterX, Y0, R2.waterZ);
    root.add(water);
    var waterLiq = new THREE.Mesh(AF.liquidGeo(AF.BK_INNER, 0.30, 5.20, 40), M.liqClear);
    waterLiq.renderOrder = 28;
    water.add(waterLiq);
    water.userData.pick = "water";

    // 铜、铁各用一支滴管：两支都插在同一只烧杯里，动作互不干扰
    row.droppers = {};
    [["cu", -0.75], ["fe", 0.75]].forEach(function (d) {
      var dp = makeDropper(M);
      dp.position.set(R2.waterX + d[1], Y0 + 0.55, R2.waterZ);
      root.add(dp);
      dp.userData.home = dp.position.clone();
      row.droppers[d[0]] = dp;
    });
    row.water = water;
    shadow(R2.waterX, R2.waterZ, 2.8, 2.8, 0.5);

    /* ---- 氢气在氯气中燃烧 */
    // 瓶口不盖玻璃片：导气管已经伸进瓶里
    var h2Bottle = makeOpenBottle(M, { pick: "h2bottle", plate: false, label: LABEL("氢气燃烧用") });
    h2Bottle.position.set(R2.h2X, Y0, R2.rowZ);
    root.add(h2Bottle);

    // 氢气发生装置：试管里装锌粒和稀硫酸，单孔塞 + 导气管
    var srcRack = makeRack(M, 6.4);
    srcRack.position.set(R2.srcX, Y0, R2.rowZ);
    root.add(srcRack);

    var srcTube = makeTestTube(M, { pick: "h2src", level: 5.4, mat: M.liqClear });
    srcTube.position.set(R2.srcX, Y0 + 0.8, R2.rowZ);
    root.add(srcTube);

    var srcStop = new THREE.Mesh(AF.lathe([
      [0.0005, 0.00], [0.70, 0.00], [0.82, 1.55], [0.82, 1.80], [0.0005, 1.80]
    ], 32), M.stopper);
    srcStop.position.y = 11.25;
    srcStop.castShadow = true;
    srcTube.add(srcStop);

    var zinc = new THREE.Group();
    var zseed = [[-0.30, 0.36, 0.10, 0.30], [0.28, 0.34, -0.14, 0.33], [0.02, 0.36, 0.30, 0.27],
                 [-0.20, 0.70, -0.20, 0.28], [0.30, 0.68, 0.16, 0.26], [0.00, 1.00, 0.02, 0.25]];
    zseed.forEach(function (z) {
      var m = new THREE.Mesh(new THREE.IcosahedronGeometry(z[3], 0), M.zinc);
      m.scale.set(1.25, 0.8, 1.0);
      m.position.set(z[0], z[1], z[2]);
      m.rotation.set(z[0] * 3, z[2] * 5, z[1] * 2);
      m.castShadow = true;
      zinc.add(m);
    });
    srcTube.add(zinc);

    // 导气管：从发生试管上口出来，翻过上方，伸进氯气瓶里
    var h2Tube = new THREE.Mesh(AF.pipe([
      [R2.srcX, Y0 + 0.8 + 10.6, R2.rowZ],
      [R2.srcX, Y0 + 22.0, R2.rowZ],
      [R2.h2X, Y0 + 22.0, R2.rowZ],
      [R2.h2X, Y0 + 9.2, R2.rowZ]
    ], AF.TR * 0.82, 1.7, 16), M.pipe);
    h2Tube.renderOrder = 31;
    root.add(h2Tube);
    row.h2Tube = h2Tube;

    // 苍白色火焰：氢气在氯气中燃烧，火焰是苍白色而不是淡蓝色
    var h2Flame = AF.makeFlame(2.7, 0.52, {
      ramp: [0xffffff, 0xf2f6ff, 0xe2ebff, 0xcfdcf8], opacity: 0.52
    });
    h2Flame.position.set(R2.h2X, Y0 + 9.2, R2.rowZ);
    h2Flame.visible = false;
    h2Flame.renderOrder = 42;
    root.add(h2Flame);

    var h2Light = new THREE.PointLight(0xdfe8ff, 0, 26, 2.0);
    h2Light.position.set(R2.h2X, Y0 + 10.2, R2.rowZ + 0.6);
    root.add(h2Light);

    shadow(R2.h2X, R2.rowZ, 4.4, 4.4, 0.55);
    shadow(R2.srcX, R2.rowZ, 4.0, 3.0, 0.5);
    row.h2 = { bottle: h2Bottle, tube: h2Tube, flame: h2Flame, light: h2Light, x: R2.h2X };
    row.src = { rack: srcRack, tube: srcTube, zinc: zinc, x: R2.srcX };
    row.stations.h2 = new THREE.Vector3(R2.h2X, Y0, R2.rowZ);

    /* ---- 氯离子检验：试管架上两支试管（NaCl 溶液、AgNO₃ 溶液）+ 胶头滴管 */
    var rack = makeRack(M, 13.0);
    rack.position.set(R2.rackX, Y0, R2.rowZ);
    root.add(rack);

    var tubeA = makeTestTube(M, { pick: "tube-nacl", level: 5.0, mat: null });
    tubeA.position.set(R2.rackX - 3.2, Y0 + 0.8, R2.rowZ);
    root.add(tubeA);

    var tubeB = makeTestTube(M, { pick: "tube-agno3", level: 5.0, mat: null });
    tubeB.position.set(R2.rackX + 3.2, Y0 + 0.8, R2.rowZ);
    root.add(tubeB);

    // 滴管插在 AgNO₃ 试管里（尖嘴浸在液面下）
    var dropper = makeDropper(M);
    dropper.position.set(R2.rackX + 3.2, Y0 + 0.8 + 1.0, R2.rowZ);
    root.add(dropper);
    dropper.userData.home = dropper.position.clone();

    shadow(R2.rackX, R2.rowZ, 7.4, 3.0, 0.5);
    row.ion = { rack: rack, tubeA: tubeA, tubeB: tubeB, dropper: dropper, x: R2.rackX };
    row.stations.ion = new THREE.Vector3(R2.rackX, Y0, R2.rowZ);

    return row;
  };

})(window.AF);
