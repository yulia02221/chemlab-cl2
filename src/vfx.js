/* vfx.js — 液体、气体体积、气泡、火焰、试纸与布条变色 */
window.AF = window.AF || {};
(function (AF) {
  "use strict";

  var _m4 = new THREE.Matrix4();
  var _s = new THREE.Vector3();

  /* ------------------------------------------------------ 运行时可染色的液体 */
  // liquidGlass 把染色写死在着色器里；这里再乘一个 uniform，颜色就能跟着 sim 走。
  function tintable(mat) {
    var inner = mat.onBeforeCompile;
    var u = { uTint: { value: new THREE.Color(1, 1, 1) }, uScat: { value: 0 } };
    mat.userData.tintU = u;
    mat.onBeforeCompile = function (shader) {
      inner(shader);
      shader.uniforms.uTint = u.uTint;
      shader.uniforms.uScat = u.uScat;
      shader.fragmentShader = "uniform vec3 uTint;\nuniform float uScat;\n" +
        shader.fragmentShader.replace(
          "gl_FragColor = vec4(_c, _a);",
          // 有色溶液不能只"把背景乘暗"：深色台面上背景本来就是黑的，乘完还是黑的。
          // 真实的溶液是被主光穿透后带着自己的颜色出射的，所以要加一份体散射。
          "gl_FragColor = vec4(_c * uTint + uTint * uScat * _body, _a);"
        );
    };
    var key = mat.customProgramCacheKey ? mat.customProgramCacheKey() : "";
    mat.customProgramCacheKey = function () { return key + "_tint"; };
    return mat;
  }
  AF.tintable = tintable;

  /* ------------------------------------------------ 试纸 / 布条的可反应材质 */
  // 氯气从瓶底往上走，最先碰到的是试纸下端，所以变色是从下往上推进的，
  // 不是整条同时变色。颜色分三段：A → B → C（石蕊要先变红再褪色）。
  // 另加一层纤维颗粒：纸和布不是一块平涂的塑料。
  function reactive(mat, h) {
    var u = {
      uA: { value: new THREE.Color(1, 1, 1) },
      uB: { value: new THREE.Color(1, 1, 1) },
      uC: { value: new THREE.Color(1, 1, 1) },
      uP1: { value: 0 },
      uP2: { value: 0 },
      uH: { value: h }
    };
    mat.userData.rx = u;
    mat.color.setRGB(1, 1, 1);
    mat.onBeforeCompile = function (shader) {
      Object.keys(u).forEach(function (k) { shader.uniforms[k] = u[k]; });
      shader.vertexShader = "uniform float uH;\nvarying vec2 vLP;\nvarying float vLY;\n" +
        shader.vertexShader.replace("#include <begin_vertex>",
          "#include <begin_vertex>\n  vLP = position.xy;\n  vLY = position.y / uH + 0.5;");
      shader.fragmentShader = [
        "uniform vec3 uA; uniform vec3 uB; uniform vec3 uC; uniform float uP1; uniform float uP2;",
        "varying vec2 vLP; varying float vLY;",
        "float hash21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }",
        shader.fragmentShader
      ].join("\n");
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <map_fragment>",
        [
          "#include <map_fragment>",
          "{",
          "  float _f = 1.0 - vLY;",
          "  float _k1 = smoothstep(_f - 0.15, _f + 0.15, uP1 * 1.34 - 0.16);",
          "  float _k2 = smoothstep(_f - 0.15, _f + 0.15, uP2 * 1.34 - 0.16);",
          "  vec3 _col = mix(mix(uA, uB, _k1), uC, _k2);",
          "  vec2 _g = vLP * vec2(30.0, 70.0);",
          "  float _n = hash21(floor(_g)) * 0.6 + hash21(floor(_g * 2.7)) * 0.4;",
          "  diffuseColor.rgb = _col * (0.88 + 0.24 * _n);",
          "}"
        ].join("\n")
      );
    };
    mat.customProgramCacheKey = function () { return "reactive"; };
    return u;
  }

  /* ------------------------------------------------------------ 气泡粒子池 */
  // 真实的气泡不是一串等大、等速、直线上浮的小球：
  //   · 尺寸是偏态分布 —— 绝大多数很小，偶尔冒出一个大的
  //   · 上升速度随尺寸变大（大气泡浮力大、阻力也大，但终速仍更高）
  //   · 路径不直：气泡尾流左右摆动，越大摆得越开（之字形上升）
  //   · 形状不是球：大于 1 mm 的气泡被压成扁球，并且上下振荡
  //   · 到液面不会凭空消失：先贴在水面上摊开、变薄，然后破裂并留下一圈涟漪
  function BubblePool(parent, n, mat, rippleN) {
    this.mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), mat, n);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 38;
    parent.add(this.mesh);
    this.p = [];
    var zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (var i = 0; i < n; i++) {
      this.p.push({ alive: false, pop: -1, x0: 0, z0: 0, x: 0, y: 0, z: 0, vy: 0, r: 0,
                    ph: 0, ph2: 0, fr: 6, amp: 0, sq: 0, sqF: 9, sqP: 0, y0: 0 });
      this.mesh.setMatrixAt(i, zero);
    }
    this.seed = 0;
    this.acc = 0;
    this.topY = 0;

    this.ring = null;
    if (rippleN) {
      var rg = new THREE.RingGeometry(0.66, 1.0, 30);
      rg.rotateX(-Math.PI / 2);
      this.ring = new THREE.InstancedMesh(rg, new THREE.MeshBasicMaterial({
        color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending,
        depthWrite: false, side: THREE.DoubleSide
      }), rippleN);
      this.ring.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.ring.frustumCulled = false;
      this.ring.renderOrder = 39;
      parent.add(this.ring);
      this.rp = [];
      var black = new THREE.Color(0, 0, 0);
      for (var k = 0; k < rippleN; k++) {
        this.rp.push({ t: 1, x: 0, z: 0, r: 0 });
        this.ring.setMatrixAt(k, zero);
        this.ring.setColorAt(k, black);
      }
      this.rseed = 0;
    }
  }

  BubblePool.prototype.spawn = function (x, y, z, r, vy) {
    var b = this.p[this.seed % this.p.length];
    this.seed++;
    b.alive = true;
    b.pop = -1;
    b.x0 = x; b.z0 = z; b.x = x; b.z = z;
    b.y = y; b.y0 = y;
    b.r = r; b.vy = vy;
    b.ph = Math.random() * 6.283;
    b.ph2 = Math.random() * 6.283;
    b.fr = AF.rand(5.2, 9.4);
    b.amp = r * AF.rand(0.55, 1.9);
    b.sq = AF.rand(0.05, 0.17);
    b.sqF = AF.rand(7.5, 13.5);
    b.sqP = Math.random() * 6.283;
  };

  BubblePool.prototype.step = function (dt, topY, rAt) {
    this.topY = topY;
    var POP = 0.12;
    for (var i = 0; i < this.p.length; i++) {
      var b = this.p[i], sx = 0, sy = 0, py = b.y;
      if (b.alive) {
        if (b.pop < 0) {
          b.y += b.vy * dt;
          b.ph += dt * b.fr;
          b.ph2 += dt * b.fr * 0.83;
          // 之字形上升：离开管口越远，摆动越放开
          var k = AF.clamp((b.y - b.y0) / 3.2, 0, 1);
          b.x = b.x0 + Math.sin(b.ph) * b.amp * (0.30 + 0.70 * k);
          b.z = b.z0 + Math.cos(b.ph2) * b.amp * (0.30 + 0.70 * k);
          if (rAt) {
            var rr = rAt(b.y) - b.r - 0.04;
            var d = Math.hypot(b.x, b.z);
            if (rr > 0.02 && d > rr) { var kk = rr / d; b.x *= kk; b.z *= kk; b.x0 *= kk; b.z0 *= kk; }
          }
          if (b.y >= topY - b.r * 0.55) { b.pop = 0; b.y = topY - b.r * 0.45; }
        } else {
          b.pop += dt;
          if (b.pop >= POP) {
            b.alive = false;
            if (this.ring) {
              var rp = this.rp[this.rseed % this.rp.length];
              this.rseed++;
              rp.t = 0; rp.x = b.x; rp.z = b.z; rp.r = b.r;
            }
          }
        }
      }
      if (b.alive) {
        var e = b.sq * Math.sin(b.ph * b.sqF / b.fr + b.sqP);
        sx = b.r * (1 + e); sy = b.r * (1 - 1.25 * e);
        py = b.y;
        if (b.pop >= 0) {
          // 贴在水面上摊开、变薄
          var pk = b.pop / POP;
          sx = b.r * (1.05 + 1.9 * pk);
          sy = b.r * 0.50 * (1 - pk) + 0.004;
          py = topY - sy * 0.35;
        }
        _m4.makeScale(sx, sy, sx);
        _m4.setPosition(b.x, py, b.z);
      } else _m4.makeScale(0, 0, 0);
      this.mesh.setMatrixAt(i, _m4);
    }
    this.mesh.instanceMatrix.needsUpdate = true;

    if (this.ring) {
      var c = new THREE.Color();
      for (var j = 0; j < this.rp.length; j++) {
        var q = this.rp[j];
        if (q.t < 1) {
          q.t += dt / 0.46;
          var s = q.r * (1.15 + 3.4 * Math.min(1, q.t));
          _m4.makeScale(s, 1, s);
          _m4.setPosition(q.x, topY + 0.03, q.z);
          var f = Math.max(0, 1 - q.t);
          this.ring.setColorAt(j, c.setScalar(f * f * 0.30));
        } else {
          _m4.makeScale(0, 0, 0);
          this.ring.setColorAt(j, c.setScalar(0));
        }
        this.ring.setMatrixAt(j, _m4);
      }
      this.ring.instanceMatrix.needsUpdate = true;
      if (this.ring.instanceColor) this.ring.instanceColor.needsUpdate = true;
    }
  };

  BubblePool.prototype.clear = function () {
    for (var i = 0; i < this.p.length; i++) this.p[i].alive = false;
    if (this.rp) for (var j = 0; j < this.rp.length; j++) this.rp[j].t = 1;
  };

  // 偏态尺寸分布：多数小、偶尔大
  function bubR(lo, hi) { return lo + (hi - lo) * Math.pow(Math.random(), 2.6); }
  // 上升终速随尺寸变大
  function bubV(r, lo, hi, v0, v1) {
    var k = AF.clamp((r - lo) / (hi - lo), 0, 1);
    return AF.lerp(v0, v1, k) * AF.rand(0.88, 1.12);
  }

  /* ===================================================================== */
  AF.VFX = {
    build: function (scene, M, lab) {
      this.M = M;
      this.lab = lab;
      this.time = 0;

      var C = {
        gas: AF.lin(0xb4d95c),
        wet0: AF.lin(0x8e2a24),
        bleach: AF.lin(0xece8e0),
        ki0: AF.lin(0xf2efe4),
        kiBlue: AF.lin(0x27469e),
        lit0: AF.lin(0x5a6fb0),
        litRed: AF.lin(0xc23a4a),
        litBleach: AF.lin(0xeeebe4),
        pink: AF.lin(0xf0c8cc),
        cl2aq: AF.lin(0xc8e07a),
        white: new THREE.Color(1, 1, 1)
      };
      this.C = C;

      /* ---------------- 弯月面材质 ---------------- */
      // 弯月面是液面与器壁交界处被表面张力拉起来的一圈亮边 —— 液体最容易被认出来的特征
      this.menMat = new THREE.MeshPhysicalMaterial({
        color: AF.lin(0xf2fbff), transparent: true, opacity: 0.62, roughness: 0.03,
        metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02,
        envMapIntensity: 2.4, depthWrite: false
      });

      // 液面本体：近乎镜面。视线几乎贴着液面看过去时，水的菲涅尔反射率很高，
      // 所以液面是一条清楚的亮带，而不是"和瓶壁一样透明"。
      this.surfMat = new THREE.MeshPhysicalMaterial({
        color: AF.lin(0x0c1318), transparent: true, opacity: 0.20, roughness: 0.015,
        metalness: 0, clearcoat: 1, clearcoatRoughness: 0.01,
        envMapIntensity: 1.5, depthWrite: false, side: THREE.DoubleSide
      });
      this.surfMat.onBeforeCompile = function (shader) {
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <dithering_fragment>",
          [
            "#include <dithering_fragment>",
            "vec3 _c = gl_FragColor.rgb;",
            "float _a0 = gl_FragColor.a;",
            "float _ndv = abs(dot(normalize(normal), normalize(vViewPosition)));",
            // 掠射角下水面接近全反射
            "float _fr = pow(1.0 - clamp(_ndv, 0.0, 1.0), 3.0);",
            "float _sp = max(_c.r, max(_c.g, _c.b));",
            "gl_FragColor = vec4(_c, clamp(_a0 + _sp * 0.90 + _fr * 0.16, 0.0, 0.90));"
          ].join("\n")
        );
      };
      this.surfMat.customProgramCacheKey = function () { return "pliqsurf"; };

      /* ---------------- 烧瓶：液体 + 二氧化锰粉末 ---------------- */
      this.flaskMat = tintable(AF.liquidGlass(new THREE.MeshPhysicalMaterial({
        color: AF.lin(0x06090b), metalness: 0, roughness: 0.04, transparent: true, opacity: 0.30,
        envMapIntensity: 1.30, clearcoat: 0.3, clearcoatRoughness: 0.04, ior: 1.34,
        side: THREE.DoubleSide, depthWrite: false
      }), 0.9, 0.30, "0.94,0.98,0.99"));
      this.flaskLiquid = new THREE.Mesh(new THREE.BufferGeometry(), this.flaskMat);
      this.flaskLiquid.renderOrder = 28;
      this.flaskLiquid.visible = false;
      lab.flask.add(this.flaskLiquid);

      this.flaskMen = new THREE.Group();
      this.flaskMen.visible = false;
      lab.flask.add(this.flaskMen);

      this.powder = new THREE.Mesh(new THREE.BufferGeometry(), M.mno2);
      // 粉末在液体里：必须画在液体之后才是"透过液体看到"的样子。
      // 留在液体之前的话会被液体的遮挡量吃掉，只能靠折射贴图里那份被透镜挪走的副本。
      this.powder.renderOrder = 28.5;
      this.powder.visible = false;
      lab.flask.add(this.powder);
      // 折射背景通道里也不要它，否则液体里会出现一份被挪走的重影
      lab.refractHide.push(this.powder);

      // 粉末颗粒：让黑色粉末近看有颗粒感，而不是一块黑饼
      var GRAIN = 70;
      this.grain = new THREE.InstancedMesh(
        new THREE.IcosahedronGeometry(1, 0), M.mno2, GRAIN);
      this.grain.frustumCulled = false;
      this.grain.renderOrder = 28.5;
      this.grain.visible = false;
      lab.flask.add(this.grain);
      lab.refractHide.push(this.grain);
      this.grainSeed = [];
      for (var i = 0; i < GRAIN; i++) {
        this.grainSeed.push({
          a: Math.random() * 6.283, u: Math.sqrt(Math.random()),
          r: AF.rand(0.045, 0.11), y: AF.rand(-0.02, 0.05)
        });
      }

      /* ---------------- 分液漏斗：浓盐酸 ---------------- */
      this.sepMat = AF.liquidGlass(new THREE.MeshPhysicalMaterial({
        color: AF.lin(0x06090b), metalness: 0, roughness: 0.04, transparent: true, opacity: 0.30,
        envMapIntensity: 1.30, clearcoat: 0.3, clearcoatRoughness: 0.04, ior: 1.34,
        side: THREE.DoubleSide, depthWrite: false
      }), 0.9, 0.30, "0.95,0.98,0.99");
      this.sepLiquid = new THREE.Mesh(new THREE.BufferGeometry(), this.sepMat);
      this.sepLiquid.renderOrder = 28;
      this.sepLiquid.visible = false;
      lab.sep.add(this.sepLiquid);

      this.sepMen = new THREE.Group();
      this.sepMen.visible = false;
      lab.sep.add(this.sepMen);

      // 误把二氧化锰倒进分液漏斗：粉末堆在漏斗底部（探索模式做错时的真实后果）
      this.sepPowder = new THREE.Mesh(new THREE.BufferGeometry(), M.mno2);
      this.sepPowder.renderOrder = 28.5;
      this.sepPowder.visible = false;
      lab.sep.add(this.sepPowder);
      lab.refractHide.push(this.sepPowder);

      /* ---------------- 洗气瓶：饱和食盐水 / 浓硫酸 ---------------- */
      this.wash1Mat = AF.liquidGlass(new THREE.MeshPhysicalMaterial({
        color: AF.lin(0x06090b), metalness: 0, roughness: 0.04, transparent: true, opacity: 0.30,
        envMapIntensity: 1.30, clearcoat: 0.3, clearcoatRoughness: 0.04, ior: 1.34,
        side: THREE.DoubleSide, depthWrite: false
      }), 0.9, 0.30, "0.94,0.98,0.99");
      this.wash2Mat = AF.liquidGlass(new THREE.MeshPhysicalMaterial({
        color: AF.lin(0x06090b), metalness: 0, roughness: 0.06, transparent: true, opacity: 0.36,
        envMapIntensity: 1.35, clearcoat: 0.35, clearcoatRoughness: 0.05, ior: 1.43,
        side: THREE.DoubleSide, depthWrite: false
      }), 1.0, 0.42, "0.98,0.95,0.86");

      this.wash1Liquid = this.staticLiquid(lab.wash1, AF.WASH_INNER, 0.30, AF.Sim.WASH_LEVEL, this.wash1Mat);
      this.wash2Liquid = this.staticLiquid(lab.wash2, AF.WASH_INNER, 0.30, AF.Sim.WASH_LEVEL, this.wash2Mat);
      this.wash1Men = this.staticMeniscus(lab.wash1, AF.WASH_INNER, AF.Sim.WASH_LEVEL);
      this.wash2Men = this.staticMeniscus(lab.wash2, AF.WASH_INNER, AF.Sim.WASH_LEVEL);

      /* ---------------- 尾气烧杯：NaOH 溶液 ---------------- */
      this.beakerMat = tintable(AF.liquidGlass(new THREE.MeshPhysicalMaterial({
        color: AF.lin(0x06090b), metalness: 0, roughness: 0.04, transparent: true, opacity: 0.30,
        envMapIntensity: 1.30, clearcoat: 0.3, clearcoatRoughness: 0.04, ior: 1.34,
        side: THREE.DoubleSide, depthWrite: false
      }), 0.9, 0.30, "0.94,0.98,0.99"));
      this.beakerLiquid = this.staticLiquid(lab.beaker, AF.BK_INNER, 0.30, AF.Sim.BEAKER_LEVEL, this.beakerMat);
      this.beakerMen = this.staticMeniscus(lab.beaker, AF.BK_INNER, AF.Sim.BEAKER_LEVEL);

      // 检漏时升进漏斗颈的液柱
      this.columnMat = AF.liquidGlass(new THREE.MeshPhysicalMaterial({
        color: AF.lin(0x06090b), metalness: 0, roughness: 0.04, transparent: true, opacity: 0.34,
        envMapIntensity: 1.30, clearcoat: 0.3, clearcoatRoughness: 0.04, ior: 1.34,
        side: THREE.DoubleSide, depthWrite: false
      }), 0.9, 0.30, "0.94,0.98,0.99");
      this.column = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 1, 14, 1, false), this.columnMat);
      this.column.renderOrder = 28;
      this.column.visible = false;
      lab.funnel.add(this.column);

      /* ---------------- 气体体积 ---------------- */
      // 氯气：薄处是很淡的黄绿，厚处才显出黄绿色。σ 是每单位光程的消光系数。
      var GAS = { pale: 0xe6efb4, deep: 0xa8c94c, sigma: 0.05 };
      this.gasFlask = AF.makeGasPair(lab.flask,
        { pale: GAS.pale, deep: GAS.deep, sigma: 0.042, scale: 1.75 });
      this.gasWash1 = AF.makeGasPair(lab.wash1,
        { pale: GAS.pale, deep: GAS.deep, sigma: GAS.sigma, scale: 1.15 });
      this.gasWash2 = AF.makeGasPair(lab.wash2,
        { pale: GAS.pale, deep: GAS.deep, sigma: GAS.sigma, scale: 1.15 });
      this.gasCollect = AF.makeGasPair(lab.collect,
        { pale: GAS.pale, deep: GAS.deep, sigma: GAS.sigma, scale: 1.0 });
      this.gasProp = AF.makeGasPair(lab.prop,
        { pale: GAS.pale, deep: GAS.deep, sigma: GAS.sigma, scale: 1.0 });

      // 漏气时瓶塞处逸出的氯气：没有容器约束，按羽流衰减，形体由密度决定
      this.gasLeak = AF.makeGasPair(lab.flask,
        { pale: GAS.pale, deep: GAS.deep, sigma: 0.045, scale: 2.4 });
      this.gasLeak.back.geometry = this.gasLeak.front.geometry =
        new THREE.SphereGeometry(3.4, 20, 14);
      this.gasLeak.back.position.set(0, AF.H.stopperY + 3.0 - AF.H.flaskY, 0);
      this.gasLeak.front.position.copy(this.gasLeak.back.position);
      this.gasLeak.back.renderOrder = 33;
      this.gasLeak.front.renderOrder = 34;
      var leakW = new THREE.Vector3();
      lab.flask.updateWorldMatrix(true, false);
      lab.flask.getWorldPosition(leakW);
      [this.gasLeak.u, this.gasLeak.uf].forEach(function (u) {
        u.uRFix.value = 2.0;
        u.uAxis.value.set(leakW.x, leakW.z);
        u.uRadial.value = 1;
      });

      // 漏斗里的二氧化锰与浓盐酸反应：氯气从漏斗口逸出（没有容器约束，按羽流衰减）
      this.gasSep = AF.makeGasPair(lab.sep,
        { pale: GAS.pale, deep: GAS.deep, sigma: 0.045, scale: 2.4 });
      this.gasSep.back.geometry = this.gasSep.front.geometry =
        new THREE.SphereGeometry(3.4, 20, 14);
      var sepW = new THREE.Vector3();
      lab.sep.updateWorldMatrix(true, false);
      lab.sep.getWorldPosition(sepW);
      this.sepMouthY = 51.7;                    // 分液漏斗口的世界 y（浓盐酸就是倒在这里）
      this.gasSep.back.position.set(0, this.sepMouthY + 3.0 - sepW.y, 0);
      this.gasSep.front.position.copy(this.gasSep.back.position);
      this.gasSep.back.renderOrder = 33;
      this.gasSep.front.renderOrder = 34;
      this.gasSep.back.visible = this.gasSep.front.visible = false;
      [this.gasSep.u, this.gasSep.uf].forEach(function (u) {
        u.uRFix.value = 2.0;
        u.uAxis.value.set(sepW.x, sepW.z);
        u.uRadial.value = 1;
      });

      /* ---------------- 导管里的氯气 ---------------- */
      // 玻璃导管和乳胶管里的气柱：沿管长画一层带流动条纹的气芯，
      // 条纹朝气流方向走，学生一眼就能看出气往哪边走。
      this.tubeGas = [];
      (lab.gasPaths || []).forEach(function (gp) {
        var path;
        if (gp.fillet > 0) {
          path = AF.filletPath(gp.pts, gp.fillet, 10);
        } else {
          var cv = new THREE.CatmullRomCurve3(
            gp.pts.map(function (p) { return new THREE.Vector3(p[0], p[1], p[2]); }),
            false, "centripetal");
          path = [];
          for (var i = 0; i <= 60; i++) path.push(cv.getPoint(i / 60));
        }
        var len = 0;
        for (var j = 1; j < path.length; j++) len += path[j].distanceTo(path[j - 1]);
        var mat = new THREE.ShaderMaterial({
          uniforms: {
            uAmt: { value: 0 }, uTime: { value: 0 }, uLen: { value: len },
            uCol: { value: AF.lin(GAS.deep) }
          },
          vertexShader: [
            "varying vec2 vUv;",
            "varying vec3 vN;",
            "varying vec3 vV;",
            "void main() {",
            "  vUv = uv;",
            "  vec4 mv = modelViewMatrix * vec4(position, 1.0);",
            "  vN = normalize(normalMatrix * normal);",
            "  vV = normalize(-mv.xyz);",
            "  gl_Position = projectionMatrix * mv;",
            "}"
          ].join("\n"),
          fragmentShader: [
            "uniform float uAmt; uniform float uTime; uniform float uLen; uniform vec3 uCol;",
            "varying vec2 vUv; varying vec3 vN; varying vec3 vV;",
            "float h1(float x) { return fract(sin(x * 127.1) * 43758.5453); }",
            "float n1(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(h1(i), h1(i + 1.0), f); }",
            "void main() {",
            "  float s = vUv.y * uLen;",
            "  float k = uTime * 7.5;",
            "  float st = n1((s - k) * 0.34) * 0.6 + n1((s - k) * 1.15 + 17.0) * 0.4;",
            // 气柱是圆柱：视线穿过管心最厚、擦着管壁几乎为零。没有这一项就是一条硬边色带。
            "  float body = pow(abs(dot(normalize(vN), normalize(vV))), 0.8);",
            "  gl_FragColor = vec4(uCol * (0.82 + 0.46 * st), uAmt * (0.07 + 0.50 * body) * (0.72 + 0.42 * st));",
            "}"
          ].join("\n"),
          transparent: true, depthWrite: false
        });
        var m = new THREE.Mesh(AF.sweepTube(path, gp.r, 12), mat);
        // 在液体之后、玻璃之前：气芯要待在管子里，不能盖在瓶壁的高光上
        m.renderOrder = 29.6;
        m.visible = false;
        m.frustumCulled = false;
        gp.obj.add(m);
        this.tubeGas.push({ mesh: m, u: mat.uniforms, amt: 0, need: gp.need, src: gp.src });
      }, this);

      /* ---------------- 气泡 ---------------- */
      // 气泡不是玻璃件：它在液体里，中心几乎全透，靠边缘那圈全反射的亮环和
      // 亮环内侧的暗带显形。漫反射色必须接近黑 —— 用白色漫反射的话，
      // 下面那项按出射亮度加不透明度的写法会把整颗泡变成一粒实心白珠。
      var bubbleMat = new THREE.MeshPhysicalMaterial({
        color: AF.lin(0x070b0d),
        transparent: true, opacity: 0.05,
        roughness: 0.035, metalness: 0,
        clearcoat: 1, clearcoatRoughness: 0.03,
        ior: 1.33, envMapIntensity: 1.35,
        depthWrite: false
      });
      AF.premultBlend(bubbleMat);
      bubbleMat.onBeforeCompile = function (shader) {
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <dithering_fragment>",
          [
            "#include <dithering_fragment>",
            "vec3 _c = gl_FragColor.rgb;",
            "float _ndv = abs(dot(normalize(normal), normalize(vViewPosition)));",
            "float _e = 1.0 - clamp(_ndv, 0.0, 1.0);",
            "float _rim = smoothstep(0.52, 0.92, _e);",
            "float _hair = smoothstep(0.90, 1.0, _e);",
            "float _band = smoothstep(0.26, 0.54, _e) * (1.0 - smoothstep(0.54, 0.84, _e));",
            "float _sp = max(_c.r, max(_c.g, _c.b));",
            "float _a = gl_FragColor.a + _rim * 0.44 + _hair * 0.34 + _band * 0.20 + _sp * 0.95;",
            "gl_FragColor = vec4(",
            "  _c + vec3(0.88, 0.96, 0.99) * (_rim * 0.40 + _hair * 0.46),",
            "  clamp(_a, 0.0, 0.92));"
          ].join("\n")
        );
      };
      bubbleMat.customProgramCacheKey = function () { return "bubble3"; };
      this.bubbleMat = bubbleMat;

      this.bFlask = new BubblePool(lab.flask, 150, bubbleMat, 14);
      this.bWash1 = new BubblePool(lab.wash1, 90, bubbleMat, 10);
      this.bWash2 = new BubblePool(lab.wash2, 90, bubbleMat, 10);
      this.bTail = new BubblePool(lab.beaker, 120, bubbleMat, 12);

      /* ---------------- 火焰 ---------------- */
      this.flameLight = new THREE.PointLight(0xffb070, 0, 34, 2.0);
      this.flameLight.position.set(0, AF.LAMP_WICK_Y + 1.6, 0);
      lab.lamp.add(this.flameLight);
      this.flameK = 0;

      /* ---------------- 试纸 / 布条材质（颜色由 sim 驱动） ---------------- */
      var S = lab.strips;
      this.strips = S;
      this.mats = {
        dry: S.dry.userData.mat,
        wet: S.wet.userData.mat,
        ki: S.ki.userData.mat,
        litmus: S.litmus.userData.mat,
        full: S.full.userData.mat
      };
      // 起始色取材质原色，然后改由着色器 uniform 驱动
      this.rx = {};
      Object.keys(this.mats).forEach(function (k) {
        var m = this.mats[k];
        var base = m.color.clone();
        var u = reactive(m, 4.3);
        u.uA.value.copy(base);
        u.uB.value.copy(base);
        u.uC.value.copy(base);
        this.rx[k] = u;
      }, this);
      this.baseCol = {
        dry: this.rx.dry.uA.value.clone(),
        wet: this.rx.wet.uA.value.clone(),
        ki: this.rx.ki.uA.value.clone(),
        litmus: this.rx.litmus.uA.value.clone(),
        full: this.rx.full.uA.value.clone()
      };
      // 变色终点
      this.rx.dry.uC.value.copy(C.bleach);
      this.rx.wet.uB.value.copy(C.bleach);
      this.rx.ki.uB.value.copy(C.kiBlue);
      this.rx.full.uB.value.copy(C.kiBlue);
      this.rx.litmus.uB.value.copy(C.litRed);
      this.rx.litmus.uC.value.copy(C.litBleach);

      /* ---------------- 倒药液流 ---------------- */
      this.streamMat = new THREE.MeshPhysicalMaterial({
        color: AF.lin(0xdcecf2), transparent: true, opacity: 0.42, roughness: 0.03,
        metalness: 0, clearcoat: 1, envMapIntensity: 1.6, depthWrite: false
      });
      this.stream = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1, 10, 1, false), this.streamMat);
      this.stream.renderOrder = 36;
      this.stream.visible = false;
      scene.add(this.stream);

      /* ---------------- 状态缓存 ---------------- */
      this.last = { flaskH: -1, sepH: -1, collectTop: -1, propTop: -1, powder: -1, sepPowder: -1 };

      return this;
    },

    /* -------------------------------------------------------- 构造辅助 */
    staticLiquid: function (parent, prof, y0, y1, mat) {
      var m = new THREE.Mesh(AF.liquidGeo(prof, y0, y1, 56), mat);
      m.renderOrder = 28;
      parent.add(m);
      return m;
    },

    staticMeniscus: function (parent, prof, y) {
      var g = new THREE.Group();
      g.position.y = y;
      g.add(this.meniscusRing(AF.innerR(prof, y)));
      g.add(this.surfaceDisc(AF.innerR(prof, y)));
      parent.add(g);
      return g;
    },

    meniscusRing: function (r) {
      var m = new THREE.Mesh(new THREE.TorusGeometry(Math.max(0.2, r - 0.016), 0.062, 8, 64), this.menMat);
      m.rotation.x = -Math.PI / 2;
      m.renderOrder = 29;
      return m;
    },

    surfaceDisc: function (r) {
      var d = new THREE.Mesh(new THREE.CircleGeometry(Math.max(0.2, r - 0.016), 64), this.surfMat);
      d.rotation.x = -Math.PI / 2;
      d.renderOrder = 29;
      return d;
    },

    // 液面半径随液位变化，环和面片要一起重建
    rebuildMeniscus: function (grp, r) {
      while (grp.children.length) {
        var c = grp.children.pop();
        c.geometry.dispose();
      }
      grp.add(this.meniscusRing(r));
      grp.add(this.surfaceDisc(r));
    },

    setGas: function (pair, prof, y0, y1, amt) {
      var base = pair.back.parent.position.y;
      if (y1 - y0 < 0.05 || amt <= 0.004) {
        pair.back.visible = pair.front.visible = false;
        pair.u.uAmt.value = pair.uf.uAmt.value = 0;
        return;
      }
      var g = AF.liquidGeo(prof, y0, y1, 48);
      if (!g) { pair.back.visible = pair.front.visible = false; return; }
      pair.back.geometry.dispose(); pair.front.geometry.dispose();
      pair.back.geometry = g;
      pair.front.geometry = g;
      pair.back.visible = pair.front.visible = true;
      [pair.u, pair.uf].forEach(function (u) {
        u.uBase.value = base + y0;
        u.uTop.value = base + y1;
        u.uAmt.value = amt;
      });
    },

    /* ---------------------------------------------------------- 每帧更新 */
    update: function (dt, sim, asm) {
      this.time += dt;
      var L = this.last, lab = this.lab, C = this.C;
      var placed = function (id) {
        return !asm || !asm.get(id) || asm.get(id).placed;
      };

      /* ---- 烧瓶液体 */
      var fh = sim.flaskHeight();
      if (Math.abs(fh - L.flaskH) > 0.03) {
        L.flaskH = fh;
        var y0 = 0.16;
        var g = fh > 0.05 ? AF.liquidGeo(AF.FLASK_INNER, y0, y0 + fh, 64) : null;
        this.flaskLiquid.geometry.dispose();
        this.flaskLiquid.geometry = g || new THREE.BufferGeometry();
        this.flaskLiquid.visible = !!g;
        var rm = AF.flaskInnerR(y0 + fh);
        this.rebuildMeniscus(this.flaskMen, rm);
        this.flaskMen.position.y = y0 + fh;
        this.flaskMen.visible = !!g && fh > 0.10;
      }

      /* ---- 二氧化锰粉末 */
      var pk = sim.nMnO2 > 1e-6 ? 1 : 0;
      if (pk !== L.powder) {
        L.powder = pk;
        this.powder.visible = !!pk;
        this.grain.visible = !!pk;
        if (pk) this.buildPowder();
      }

      /* ---- 分液漏斗液体 */
      var sh = sim.sepHeight();
      if (Math.abs(sh - L.sepH) > 0.03) {
        L.sepH = sh;
        var sg = sim.vSep > 1e-6 ? AF.liquidGeo(AF.SEP_INNER, AF.SEP_BODY_Y0, sh, 56) : null;
        this.sepLiquid.geometry.dispose();
        this.sepLiquid.geometry = sg || new THREE.BufferGeometry();
        this.sepLiquid.visible = !!sg;
        var sr = AF.sepInnerR(sh);
        this.rebuildMeniscus(this.sepMen, sr);
        this.sepMen.position.y = sh;
        this.sepMen.visible = !!sg;
      }

      /* ---- 误倒进分液漏斗的二氧化锰 */
      var spk = sim.mno2InSep > 1e-6 ? 1 : 0;
      if (spk !== L.sepPowder) {
        L.sepPowder = spk;
        this.sepPowder.visible = !!spk;
        if (spk) this.buildSepPowder();
      }

      /* ---- 漏斗口逸出的氯气 */
      var sepAmt = AF.clamp((sim.sepFlow || 0) / 1.2e-4, 0, 1);
      this.gasSep.back.visible = this.gasSep.front.visible = sepAmt > 0.01;
      var self = this;
      [this.gasSep.u, this.gasSep.uf].forEach(function (u) {
        u.uAmt.value = sepAmt;
        u.uBase.value = self.sepMouthY - 0.4;
        u.uTop.value = self.sepMouthY + 6.4;
      });

      /* ---- 气体体积 */
      var gasY0 = 0.16 + fh;
      this.setGas(this.gasFlask, AF.FLASK_INNER, gasY0 + 0.05, 15.70,
        AF.clamp(sim.gFlask / 2.2e-4, 0, 1) * (placed("flask") ? 1 : 0));

      this.setGas(this.gasWash1, AF.WASH_INNER, AF.Sim.WASH_LEVEL + 0.03, 11.05, sim.bubWash1);
      this.setGas(this.gasWash2, AF.WASH_INNER, AF.Sim.WASH_LEVEL + 0.03, 11.05, sim.bubWash2);

      var cTop = 0.32 + sim.collectFill * 10.72;
      if (Math.abs(cTop - L.collectTop) > 0.04) L.collectTop = cTop;
      this.setGas(this.gasCollect, AF.COL_INNER, 0.32, cTop, sim.collectFill > 0.01 ? 1 : 0);

      var pTop = 0.32 + sim.propFill * 10.72;
      if (Math.abs(pTop - L.propTop) > 0.04) L.propTop = pTop;
      this.setGas(this.gasProp, AF.COL_INNER, 0.32, pTop, sim.propFill > 0.01 ? 1 : 0);

      var leakAmt = sim.leakFrac() > 0 ? AF.clamp(sim.flow / 2.5e-4, 0, 1) : 0;
      this.gasLeak.back.visible = this.gasLeak.front.visible = leakAmt > 0.01;
      [this.gasLeak.u, this.gasLeak.uf].forEach(function (u) {
        u.uAmt.value = leakAmt;
        u.uBase.value = AF.H.stopperY - 0.4;
        u.uTop.value = AF.H.stopperY + 6.4;
      });

      var t = this.time;
      [this.gasFlask, this.gasWash1, this.gasWash2, this.gasCollect,
       this.gasProp, this.gasLeak, this.gasSep].forEach(function (p) {
        p.u.uTime.value = t; p.uf.uTime.value = t;
      });

      /* ---- 导管里的氯气：沿气路一段一段推进 */
      var fA = AF.clamp(sim.flow / 2.5e-4, 0, 1);
      var src = {
        flow: fA,
        wash1: sim.bubWash1,
        wash2: sim.bubWash2,
        collect: AF.smooth(0.90, 1.0, sim.collectFill) * fA,
        prop: AF.smooth(0.90, 1.0, sim.propFill) * fA
      };
      for (var gi = 0; gi < this.tubeGas.length; gi++) {
        var tg = this.tubeGas[gi];
        var ok = true;
        for (var gn = 0; gn < tg.need.length; gn++) if (!placed(tg.need[gn])) { ok = false; break; }
        var w = ok ? (src[tg.src] || 0) : 0;
        tg.amt = AF.damp(tg.amt, w, 3.2, dt);
        tg.mesh.visible = tg.amt > 0.01;
        tg.u.uAmt.value = tg.amt;
        tg.u.uTime.value = t;
      }

      /* ---- 没装到位时台面上是空瓶，不显示液体 */
      var w1 = placed("wash1"), w2 = placed("wash2"), bk = placed("beaker");
      this.wash1Liquid.visible = w1; this.wash1Men.visible = w1;
      this.wash2Liquid.visible = w2; this.wash2Men.visible = w2;
      this.beakerLiquid.visible = bk; this.beakerMen.visible = bk;

      /* ---- 气泡 */
      // 洗气瓶里是导管口冒出来的一串气泡：真实直径 2~5 mm，约为 0.25~0.6 个单位，
      // 之前写成 0.04~0.09（不到 1 mm），远看根本看不见。
      var y0f = 0.16;
      this.emit(this.bFlask, dt, sim.bubFlask * 42,
        function () {
          var r = Math.sqrt(Math.random()) * 1.5;
          var a = Math.random() * 6.283;
          var br = bubR(0.07, 0.24);
          return [Math.cos(a) * r, y0f + fh * 0.5 + 0.1, Math.sin(a) * r,
                  br, bubV(br, 0.07, 0.24, 2.0, 4.4)];
        });
      this.bFlask.step(dt, y0f + fh, function (y) { return AF.flaskInnerR(y); });

      // 洗气瓶：气泡从浸没的导管口一串串顶出来，管口处挤成一团，往上才散开
      var wy = AF.Sim.WASH_LEVEL;
      var jet = function (lo, hi, v0, v1) {
        return function () {
          var br = bubR(lo, hi);
          var a = Math.random() * 6.283, rr = Math.sqrt(Math.random()) * 0.26;
          return [-AF.WASH_HOLE + Math.cos(a) * rr, 1.46, Math.sin(a) * rr,
                  br, bubV(br, lo, hi, v0, v1)];
        };
      };
      this.emit(this.bWash1, dt, sim.bubWash1 * 15, jet(0.09, 0.30, 2.6, 5.2));
      this.bWash1.step(dt, wy, function (y) { return AF.washInnerR(y); });

      this.emit(this.bWash2, dt, sim.bubWash2 * 15, jet(0.09, 0.30, 2.2, 4.4));
      this.bWash2.step(dt, wy, function (y) { return AF.washInnerR(y); });

      // 尾气：气泡从倒扣漏斗的边缘一圈冒出来
      var by = AF.Sim.BEAKER_LEVEL;
      var tailK = Math.max(sim.bubTail, sim.leakBubbles);
      this.emit(this.bTail, dt, tailK * 34,
        function () {
          var a = Math.random() * 6.283;
          var br = bubR(0.09, 0.30);
          return [Math.cos(a) * 3.05, 2.05, Math.sin(a) * 3.05,
                  br, bubV(br, 0.09, 0.30, 2.4, 4.6)];
        });
      this.bTail.step(dt, by, function (y) { return AF.beakerInnerR(y); });

      /* ---- 检漏液柱 */
      var col = sim.column;
      this.column.visible = col > 0.01 && placed("funnel");
      if (this.column.visible) {
        var h = col * 5.6;
        this.column.scale.set(1, h, 1);
        this.column.position.y = (AF.Sim.BEAKER_LEVEL - lab.funnel.position.y) + h / 2;
      }

      /* ---- 液体颜色 */
      // 生成的 MnCl₂ 让溶液带一点浅粉色
      var pink = AF.smooth(0, 0.0011, sim.hclGen);
      this.flaskMat.userData.tintU.uTint.value.copy(C.white).lerp(C.pink, pink * 0.55);
      this.flaskMat.userData.tintU.uScat.value = pink * 0.085;
      var naohK = AF.smooth(0.62, 1.0, 1 - sim.naohLeft / AF.Sim.NAOH0);
      this.beakerMat.userData.tintU.uTint.value.copy(C.white).lerp(C.cl2aq, naohK * 0.85);
      this.beakerMat.userData.tintU.uScat.value = naohK * 0.075;

      /* ---- 火焰 */
      var fk = AF.damp(this.flameK, sim.lampOn ? 1 : 0, sim.lampOn ? 5 : 7, dt);
      this.flameK = fk;
      var fl = lab.lamp.userData.flame, co = lab.lamp.userData.core;
      fl.visible = fk > 0.02;
      co.visible = fk > 0.02;
      if (fl.visible) {
        var j = 1 + 0.06 * Math.sin(t * 15.7) + 0.03 * Math.sin(t * 31.3);
        fl.material.uniforms.uOpacity.value = 0.62 * fk;
        co.material.uniforms.uOpacity.value = 0.40 * fk;
        fl.scale.set(1, (0.55 + 0.45 * fk) * j, 1);
        co.scale.set(1, 0.6 + 0.4 * fk, 1);
        this.flameLight.intensity = 1.05 * fk * (1 + 0.22 * Math.sin(t * 15.7) + 0.10 * Math.sin(t * 31.3));
      } else {
        this.flameLight.intensity = 0;
      }

      /* ---- 布条 / 试纸变色：颜色从下端往上推进 */
      this.rx.dry.uP2.value = sim.dryBleach;
      this.rx.wet.uP1.value = sim.wetBleach;
      this.rx.ki.uP1.value = sim.kiBlue;
      this.rx.full.uP1.value = sim.fullTest;
      this.rx.litmus.uP1.value = sim.litmusRed;
      this.rx.litmus.uP2.value = sim.litmusBleach;
      // 湿布条褪色后变哑光
      this.mats.wet.roughness = AF.lerp(0.42, 0.92, sim.wetBleach);
      this.mats.wet.envMapIntensity = AF.lerp(0.55, 0.12, sim.wetBleach);
    },

    emit: function (pool, dt, rate, make) {
      if (rate <= 0) return;
      pool.acc += rate * dt;
      var n = Math.floor(pool.acc);
      if (n <= 0) return;
      pool.acc -= n;
      for (var i = 0; i < n; i++) {
        var v = make();
        pool.spawn(v[0], v[1], v[2], v[3], v[4]);
      }
    },

    buildPowder: function () {
      var y0 = 0.16, yp = 0.52;
      var pts = [[0.0005, y0]];
      var n = 10;
      for (var i = 0; i <= n; i++) {
        var y = y0 + (yp - y0) * (i / n);
        pts.push([AF.flaskInnerR(y), y]);
      }
      var rTop = AF.flaskInnerR(yp);
      pts.push([rTop * 0.72, yp + 0.10]);
      pts.push([rTop * 0.38, yp + 0.17]);
      pts.push([0.0005, yp + 0.19]);
      this.powder.geometry.dispose();
      this.powder.geometry = AF.lathe(pts, 48);

      var m4 = new THREE.Matrix4();
      for (var k = 0; k < this.grainSeed.length; k++) {
        var g = this.grainSeed[k];
        var rr = g.u * rTop * 0.96;
        var yy = yp + 0.19 * (1 - g.u * g.u) + g.y;
        m4.makeScale(g.r, g.r * 0.7, g.r);
        m4.setPosition(Math.cos(g.a) * rr, yy, Math.sin(g.a) * rr);
        this.grain.setMatrixAt(k, m4);
      }
      this.grain.instanceMatrix.needsUpdate = true;
    },

    buildSepPowder: function () {
      var y0 = AF.SEP_BODY_Y0, yp = y0 + 0.62;
      var pts = [[0.0005, y0]];
      for (var i = 0; i <= 8; i++) {
        var y = y0 + (yp - y0) * (i / 8);
        pts.push([AF.sepInnerR(y), y]);
      }
      var rTop = AF.sepInnerR(yp);
      pts.push([rTop * 0.70, yp + 0.08]);
      pts.push([rTop * 0.36, yp + 0.14]);
      pts.push([0.0005, yp + 0.16]);
      this.sepPowder.geometry.dispose();
      this.sepPowder.geometry = AF.lathe(pts, 40);
    },

    /* -------------------------------------------------- 倒药液流 */
    setStream: function (a, b) {
      if (!a) { this.stream.visible = false; return; }
      var d = new THREE.Vector3().subVectors(b, a);
      var len = d.length();
      if (len < 0.05) { this.stream.visible = false; return; }
      this.stream.visible = true;
      this.stream.scale.set(1, len, 1);
      this.stream.position.copy(a).addScaledVector(d, 0.5);
      this.stream.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    },

    reset: function () {
      this.last.flaskH = -1; this.last.sepH = -1;
      this.last.collectTop = -1; this.last.propTop = -1;
      this.last.powder = -1; this.last.sepPowder = -1;
      this.sepPowder.visible = false;
      this.gasSep.back.visible = this.gasSep.front.visible = false;
      this.bFlask.clear(); this.bWash1.clear(); this.bWash2.clear(); this.bTail.clear();
      (this.tubeGas || []).forEach(function (g) { g.amt = 0; g.mesh.visible = false; });
      this.stream.visible = false;
      this.flameK = 0;
    }
  };

})(window.AF);
