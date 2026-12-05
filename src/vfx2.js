/* vfx2.js — 后排「性质验证区」的现象：氯气、烟、火焰、白雾、沉淀、溶液
 *
 * 全部由 sim.r2 驱动；这里只负责把状态画出来，不自己推进时间。
 */
window.AF = window.AF || {};
(function (AF) {
  "use strict";

  var R2 = AF.R2;

  // 烟的颜色：钠是白烟（NaCl 固体小颗粒），铜是棕黄色烟（CuCl₂），铁是棕褐色烟（FeCl₃）
  var SMOKE = {
    na: { pale: 0xf6f8f4, deep: 0xdde2da, sigma: 0.126, scale: 1.35 },
    cu: { pale: 0xdca25c, deep: 0x8f5a1e, sigma: 0.134, scale: 1.25 },
    fe: { pale: 0xa9723f, deep: 0x6b3d18, sigma: 0.143, scale: 1.25 }
  };
  var GAS = { pale: 0xe6efb4, deep: 0xa8c94c, sigma: 0.05 };

  // 加水后得到的溶液：CuCl₂ 蓝绿色，FeCl₃ 棕黄色
  var SOLUTION = {
    cu: { tint: AF.lin(0x2e9c94), scat: 0.42 },
    fe: { tint: AF.lin(0xb06a1e), scat: 0.46 }
  };

  var BURN = ["na", "cu", "fe"];
  var CHLORIDE = AF.lin(0x4a2c14);   // 铜丝、铁丝表面生成的氯化物

  function liqMat(refrK, tintK, rgb) {
    return AF.tintable(AF.liquidGlass(new THREE.MeshPhysicalMaterial({
      color: AF.lin(0x06090b), metalness: 0, roughness: 0.04, transparent: true, opacity: 0.30,
      envMapIntensity: 1.30, clearcoat: 0.3, clearcoatRoughness: 0.04, ior: 1.34,
      side: THREE.DoubleSide, depthWrite: false
    }), refrK, tintK, rgb));
  }

  AF.VFX.buildRow2 = function (scene, M, lab) {
    var row = lab.row2;
    if (!row) return;
    this.row2 = { burn: {}, ion: {} };

    /* ---------------- 燃烧工位 ---------------- */
    BURN.forEach(function (kind) {
      var st = row[kind];
      var o = { st: st, kind: kind, lastSol: -1, lastGas: -1 };

      o.cl2 = AF.makeGasPair(st.bottle, { pale: GAS.pale, deep: GAS.deep, sigma: GAS.sigma, scale: 1.0 });
      var sm = SMOKE[kind];
      o.smoke = AF.makeGasPair(st.bottle, { pale: sm.pale, deep: sm.deep, sigma: sm.sigma, scale: sm.scale });

      if (SOLUTION[kind]) {
        o.solMat = liqMat(0.9, 0.30, "0.94,0.98,0.99");
        o.sol = new THREE.Mesh(new THREE.BufferGeometry(), o.solMat);
        o.sol.renderOrder = 28;
        o.sol.visible = false;
        st.bottle.add(o.sol);
        o.solMen = new THREE.Group();
        o.solMen.visible = false;
        st.bottle.add(o.solMen);
      }
      o.flameBase = st.flame.material.uniforms.uOpacity.value;
      // 燃烧后金属变成氯化物：钠块缩成一小粒白盐，铜丝/铁丝表面变成棕褐色
      o.sample = st.spoon.userData.sample;
      if (kind !== "na") {
        o.sampleMat = o.sample.children[0].material;
        o.sampleBase = o.sampleMat.color.clone();
      } else {
        o.metalMat = M.sodium;
        o.saltMat = M.nacl;
      }
      this.row2.burn[kind] = o;
    }, this);

    /* ---------------- 氢气在氯气中燃烧 ---------------- */
    var h2 = row.h2, src = row.src;
    var H = this.row2.h2 = { st: h2 };
    H.cl2 = AF.makeGasPair(h2.bottle, { pale: GAS.pale, deep: GAS.deep, sigma: GAS.sigma, scale: 1.0 });
    // 瓶口的盐酸白雾：H₂ + Cl₂ → 2HCl，HCl 遇空气中的水汽成白雾
    H.fog = AF.makeGasPair(h2.bottle, { pale: 0xf7f9f6, deep: 0xe4e8e2, sigma: 0.50, scale: 0.9 });
    H.fog.back.geometry = H.fog.front.geometry = new THREE.SphereGeometry(4.4, 20, 14);
    H.fog.back.position.set(0, AF.COL_TOP + 3.0, 0);
    H.fog.front.position.copy(H.fog.back.position);
    H.fog.back.renderOrder = 33;
    H.fog.front.renderOrder = 34;
    var fogW = new THREE.Vector3();
    h2.bottle.updateWorldMatrix(true, false);
    h2.bottle.getWorldPosition(fogW);
    [H.fog.u, H.fog.uf].forEach(function (u) {
      u.uRFix.value = 2.6;          // 羽流半径：比包围它的球小得多，轮廓永远落在衰减区里
      u.uAxis.value.set(fogW.x, fogW.z);
      u.uWisp.value = 1;
      u.uRadial.value = 1;
    });
    H.fogBase = h2.flame.material.uniforms.uOpacity.value;
    H.bub = new BubblePool2(src.tube, 60, this.bubbleMat);

    /* ---------------- 氯离子检验 ---------------- */
    var ion = row.ion;
    var I = this.row2.ion = { st: ion };
    I.matA = liqMat(0.9, 0.30, "0.94,0.98,0.99");   // NaCl 溶液 → 加 AgNO₃ 后生成白色 AgCl 沉淀
    I.matB = liqMat(0.9, 0.30, "0.94,0.98,0.99");   // AgNO₃ 溶液
    I.liqA = this.staticLiquid(ion.tubeA, AF.TT_INNER, 0.15, 5.0, I.matA);
    I.liqB = this.staticLiquid(ion.tubeB, AF.TT_INNER, 0.15, 5.0, I.matB);
    I.menA = this.staticMeniscus(ion.tubeA, AF.TT_INNER, 5.0);
    I.menB = this.staticMeniscus(ion.tubeB, AF.TT_INNER, 5.0);

    // 滴落的 AgNO₃ 液滴
    I.drops = [];
    for (var i = 0; i < 3; i++) {
      var d = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), this.streamMat);
      d.visible = false;
      d.renderOrder = 36;
      scene.add(d);
      I.drops.push(d);
    }

    // 铜、铁燃烧后加水用的滴管：液滴从滴管尖嘴落进瓶里
    this.row2.water = { cu: [], fe: [] };
    ["cu", "fe"].forEach(function (k) {
      for (var j = 0; j < 4; j++) {
        var w = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), this.streamMat);
        w.visible = false;
        w.renderOrder = 36;
        scene.add(w);
        this.row2.water[k].push(w);
      }
    }, this);
  };

  /* 试管里的气泡池：复用 vfx 的 BubblePool 逻辑，但气泡要小得多 */
  function BubblePool2(parent, n, mat) {
    this.parent = parent;
    this.n = n;
    this.mat = mat;
    this.items = [];
    this.acc = 0;
    var geo = new THREE.SphereGeometry(1, 14, 10);
    this.mesh = new THREE.InstancedMesh(geo, mat, n);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 38;
    this.mesh.count = 0;
    parent.add(this.mesh);
    this.m4 = new THREE.Matrix4();
  }
  BubblePool2.prototype.spawn = function (x, y, z, r, vy) {
    if (this.items.length >= this.n) this.items.shift();
    this.items.push({ x: x, y: y, z: z, r: r, vy: vy, ph: Math.random() * 6.283 });
  };
  BubblePool2.prototype.step = function (dt, topY, rAt) {
    var it = this.items, m4 = this.m4;
    for (var i = it.length - 1; i >= 0; i--) {
      var b = it[i];
      b.y += b.vy * dt;
      b.ph += dt * 7;
      if (b.y >= topY - b.r * 0.6) { it.splice(i, 1); continue; }
      var lim = rAt(b.y) - b.r;
      b.x = AF.clamp(b.x + Math.sin(b.ph) * 0.004, -lim, lim);
      b.z = AF.clamp(b.z + Math.cos(b.ph * 1.3) * 0.004, -lim, lim);
    }
    this.mesh.count = it.length;
    for (var k = 0; k < it.length; k++) {
      var q = it[k];
      m4.makeScale(q.r, q.r, q.r);
      m4.setPosition(q.x, q.y, q.z);
      this.mesh.setMatrixAt(k, m4);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  };
  BubblePool2.prototype.clear = function () { this.items.length = 0; this.mesh.count = 0; };

  /* ------------------------------------------------------------ 每帧 */
  AF.VFX.updateRow2 = function (dt, sim) {
    var row = this.lab.row2;
    if (!row || !this.row2) return;
    var t = this.time, R = sim.r2, y0 = 0.32, y1 = 11.55;

    /* ---- 金属在氯气中燃烧 */
    BURN.forEach(function (kind) {
      var o = this.row2.burn[kind], s = R[kind], st = o.st;

      // 玻璃片：先平移出去，再放到台面上
      var plate = st.bottle.userData.plate;
      if (plate) {
        var kz = AF.smooth(0, 0.6, s.plate), ky = AF.smooth(0.5, 1, s.plate);
        plate.position.set(0, AF.lerp(st.bottle.userData.plateHome.y, 0.07, ky), kz * R2.plateZ);
      }

      // 燃烧匙：整组沿立杆滑下
      st.rig.userData.slide.position.y = -R2.spoonDrop * s.drop;

      // 样品被消耗：钠块越烧越小并变成白色 NaCl，铜丝/铁丝表面变成棕褐色的氯化物
      if (kind === "na") {
        o.sample.scale.setScalar(1 - 0.80 * s.burn);
        o.sample.children[0].material = s.burn > 0.45 ? o.saltMat : o.metalMat;
      } else {
        o.sampleMat.color.copy(o.sampleBase).lerp(CHLORIDE, AF.smooth(0.05, 0.8, s.burn));
      }

      // 火焰
      var fv = s.flame;
      st.flame.visible = fv > 0.02;
      if (st.flame.visible) {
        var j = 1 + 0.06 * Math.sin(t * 17.3) + 0.03 * Math.sin(t * 33.1);
        st.flame.material.uniforms.uOpacity.value = o.flameBase * fv;
        st.flame.scale.set(1, (0.5 + 0.5 * fv) * j, 1);
        st.light.intensity = (kind === "na" ? 1.25 : 0.55) * fv * j;
      } else {
        st.light.intensity = 0;
      }

      // 瓶里的氯气被消耗掉，烟越来越多
      var cl = s.cl2;
      this.setGas(o.cl2, AF.COL_INNER, y0, y1, cl > 0.01 ? 1 : 0);
      this.setGas(o.smoke, AF.COL_INNER, y0, y1, s.smoke);
      o.cl2.u.uTime.value = o.cl2.uf.uTime.value = t;
      o.smoke.u.uTime.value = o.smoke.uf.uTime.value = t;

      // 加水后的溶液
      if (o.sol) {
        var lv = 0.30 + 1.35 * s.water;
        if (Math.abs(lv - o.lastSol) > 0.02) {
          o.lastSol = lv;
          var g = s.water > 0.02 ? AF.liquidGeo(AF.COL_INNER, 0.30, lv, 48) : null;
          o.sol.geometry.dispose();
          o.sol.geometry = g || new THREE.BufferGeometry();
          o.sol.visible = !!g;
          this.rebuildMeniscus(o.solMen, AF.colInnerR(lv));
          o.solMen.position.y = lv;
          o.solMen.visible = !!g;
        }
        var sc = SOLUTION[kind];
        o.solMat.userData.tintU.uTint.value.setRGB(1, 1, 1).lerp(sc.tint, s.sol);
        o.solMat.userData.tintU.uScat.value = sc.scat * s.sol;
      }
    }, this);

    /* ---- 氢气在氯气中燃烧 */
    var H = this.row2.h2, hs = R.h2;
    this.setGas(H.cl2, AF.COL_INNER, y0, y1, hs.cl2 > 0.01 ? 1 : 0);
    H.cl2.u.uTime.value = H.cl2.uf.uTime.value = t;
    H.fog.back.visible = H.fog.front.visible = hs.fog > 0.01;
    var fogBase = row.h2.bottle.position.y + AF.COL_TOP;
    [H.fog.u, H.fog.uf].forEach(function (u) {
      u.uAmt.value = hs.fog;
      u.uBase.value = fogBase - 1.4;
      u.uTop.value = fogBase + 7.4;
      u.uTime.value = t;
    });
    var hf = hs.flame, bl = sim.h2Blast || 0;
    if (bl > 0.01) {
      // 空气没排尽就点燃：一下刺眼的闪光，随后瓶口一团白雾
      row.h2.flame.visible = true;
      row.h2.flame.material.uniforms.uOpacity.value = H.fogBase * Math.min(1, bl * 1.5);
      var bs = 1.5 + 2.6 * bl;
      row.h2.flame.scale.set(bs, bs * (0.8 + 0.7 * bl), bs);
      row.h2.light.intensity = 4.5 * bl;
    } else if (hf > 0.02) {
      row.h2.flame.visible = true;
      var hj = 1 + 0.07 * Math.sin(t * 19.1) + 0.03 * Math.sin(t * 37.7);
      row.h2.flame.material.uniforms.uOpacity.value = H.fogBase * hf;
      row.h2.flame.scale.set(1, (0.55 + 0.45 * hf) * hj, 1);
      row.h2.light.intensity = 1.10 * hf * hj;
    } else {
      row.h2.flame.visible = false;
      row.h2.light.intensity = 0;
    }

    // 发生试管里锌粒表面冒出的氢气气泡
    var h2Flow = hs.stage === 1 ? 1 : (hs.stage === 2 || hs.stage === 3) ? 1 : 0;
    H.bub.acc += h2Flow * 16 * dt;
    while (H.bub.acc >= 1) {
      H.bub.acc -= 1;
      var br = 0.035 + Math.random() * 0.05;
      H.bub.spawn((Math.random() - 0.5) * 0.7, 0.55 + Math.random() * 0.5,
                  (Math.random() - 0.5) * 0.7, br, 0.9 + br * 8);
    }
    H.bub.step(dt, 5.35, function (y) { return AF.ttInnerR(y); });

    /* ---- 氯离子检验 */
    var I = this.row2.ion, as = R.ag, ion = row.ion;
    var home = ion.dropper.userData.home;
    // 滴管：先整支提出来（尖嘴要高出试管口），再平移到 NaCl 试管正上方，挤完原路放回
    var ky = AF.smooth(0, 0.5, as.move), kx = AF.smooth(0.5, 1, as.move);
    ion.dropper.position.set(home.x - 6.4 * kx, home.y + 12.4 * ky, home.z);
    var bulb = ion.dropper.userData.bulb, bh = ion.dropper.userData.bulbHome;
    var sq = as.squeeze;
    bulb.scale.set(bh.x * (1 - 0.34 * sq), bh.y * (1 - 0.10 * sq), bh.z * (1 - 0.34 * sq));

    // 液滴：尖嘴在 NaCl 试管上方，一滴一滴落到液面
    var tipY = ion.dropper.position.y;
    var surfY = ion.tubeA.position.y + 5.0;
    for (var i = 0; i < 3; i++) {
      var d = I.drops[i];
      var tl = as.t - i * (1.6 / 3);
      var on = as.stage === 2 && tl >= 0 && tl <= 0.45;
      d.visible = on;
      if (on) {
        var ph = tl / 0.45;
        d.position.set(ion.tubeA.position.x, AF.lerp(tipY - 0.1, surfY, ph * ph), ion.tubeA.position.z);
        d.scale.setScalar(0.75 + 0.5 * ph);
      }
    }
    // 白色 AgCl 沉淀：溶液从无色变成乳白色浑浊
    I.matA.userData.tintU.uTint.value.setRGB(1, 1, 1).lerp(AF.lin(0xfafaf7), as.precip);
    I.matA.userData.tintU.uScat.value = 0.92 * as.precip;

    /* ---- 铜、铁瓶加水：各自的滴管先提到瓶口上方，滴完再原路放回烧杯 */
    ["cu", "fe"].forEach(function (kind) {
      var s = R[kind], wd = row.droppers[kind], wh = wd.userData.home, st = row[kind];
      var drops = this.row2.water[kind];
      var ly, lx;
      if (s.back > 0) {
        lx = 1 - AF.smooth(0, 0.5, s.back);
        ly = 1 - AF.smooth(0.5, 1, s.back);
      } else {
        ly = AF.smooth(0, 0.20, s.water);
        lx = AF.smooth(0.20, 0.42, s.water);
      }
      var px = st.x + R2.addX, pz = R2.rowZ + R2.addZ;
      wd.position.set(AF.lerp(wh.x, px, lx), wh.y + 12.6 * ly, AF.lerp(wh.z, pz, lx));

      var on = s.water > 0.42 && s.back === 0;
      var tip = wd.position.y;
      var top = st.bottle.position.y + 0.30 + 1.35 * s.water;
      for (var j = 0; j < drops.length; j++) {
        var w = drops[j];
        w.visible = on;
        if (on) {
          var p2 = ((s.water * 7 + j * 0.25) % 1);
          w.position.set(px, AF.lerp(tip - 0.1, top, p2 * p2), pz);
          w.scale.setScalar(0.8 + 0.5 * p2);
        }
      }
    }, this);
  };

  AF.VFX.resetRow2 = function () {
    if (!this.row2) return;
    this.row2.h2.bub.clear();
    var I = this.row2.ion;
    for (var i = 0; i < I.drops.length; i++) I.drops[i].visible = false;
    BURN.forEach(function (k) {
      var o = this.row2.burn[k];
      o.lastSol = -1;
      o.sample.scale.setScalar(1);
      if (o.sampleMat) o.sampleMat.color.copy(o.sampleBase);
      else o.sample.children[0].material = o.metalMat;
    }, this);
    var W = this.row2.water;
    ["cu", "fe"].forEach(function (k) {
      for (var j = 0; j < W[k].length; j++) W[k][j].visible = false;
    });
  };

})(window.AF);
