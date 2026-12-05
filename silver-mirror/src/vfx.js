/* vfx.js — 液体、银镜、沉淀、液滴、水汽、气泡、火焰
 *
 * 所有现象都由 sim 的状态驱动：状态变了才出现，状态消失就收掉。
 * 量为 0 时一律 visible = false（不留一层看不见的壳）。 */
window.AF = window.AF || {};
(function (AF) {
  "use strict";

  var _m4 = new THREE.Matrix4();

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

  /* ------------------------------------------------------------ 气泡粒子池 */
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

  function bubR(lo, hi) { return lo + (hi - lo) * Math.pow(Math.random(), 2.6); }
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
        white: new THREE.Color(1, 1, 1),
        brown: AF.lin(0x6b4526),      // Ag₂O 沉淀：棕黑
        black: AF.lin(0x17171a)       // 银粉
      };
      this.C = C;

      /* ---------------- 弯月面 / 液面材质（与参考实验同一套） ---------------- */
      this.menMat = new THREE.MeshPhysicalMaterial({
        color: AF.lin(0xf2fbff), transparent: true, opacity: 0.62, roughness: 0.03,
        metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02,
        envMapIntensity: 2.4, depthWrite: false
      });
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
            "float _fr = pow(1.0 - clamp(_ndv, 0.0, 1.0), 3.0);",
            "float _sp = max(_c.r, max(_c.g, _c.b));",
            "gl_FragColor = vec4(_c, clamp(_a0 + _sp * 0.90 + _fr * 0.16, 0.0, 0.90));"
          ].join("\n")
        );
      };
      this.surfMat.customProgramCacheKey = function () { return "pliqsurf"; };

      /* ---------------- 试管里的液体 ---------------- */
      // 无色澄清；有 Ag₂O 沉淀时变棕黑浑浊（uTint / uScat 由 sim.precipK 驱动）
      this.tubeMat = tintable(AF.liquidGlass(new THREE.MeshPhysicalMaterial({
        color: AF.lin(0x06090b), metalness: 0, roughness: 0.04, transparent: true, opacity: 0.30,
        envMapIntensity: 1.30, clearcoat: 0.3, clearcoatRoughness: 0.04, ior: 1.34,
        side: THREE.DoubleSide, depthWrite: false
      }), 0.9, 0.30, "0.94,0.98,0.99"));
      this.tubeLiquid = new THREE.Mesh(new THREE.BufferGeometry(), this.tubeMat);
      this.tubeLiquid.renderOrder = 28;
      this.tubeLiquid.visible = false;
      lab.tube.add(this.tubeLiquid);

      this.tubeMen = new THREE.Group();
      this.tubeMen.visible = false;
      lab.tube.add(this.tubeMen);

      // 清亮液体（滴管里的液柱、废液缸里的废液）
      this.clearMat = AF.liquidGlass(new THREE.MeshPhysicalMaterial({
        color: AF.lin(0x06090b), metalness: 0, roughness: 0.04, transparent: true, opacity: 0.30,
        envMapIntensity: 1.30, clearcoat: 0.3, clearcoatRoughness: 0.04, ior: 1.34,
        side: THREE.DoubleSide, depthWrite: false
      }), 0.9, 0.30, "0.94,0.98,0.99");

      /* ---------------- Ag₂O 沉淀颗粒 + 沉淀层 ---------------- */
      this.precipMat = new THREE.MeshStandardMaterial({
        color: AF.lin(0x33200f), metalness: 0.02, roughness: 0.95, envMapIntensity: 0.14,
        transparent: true, opacity: 1
      });
      // 沉淀层：沉在试管底部的一层棕黑色粉末（颗粒感由下面的 InstancedMesh 补）
      this.sediment = new THREE.Mesh(new THREE.BufferGeometry(), this.precipMat);
      this.sediment.renderOrder = 28.5;
      this.sediment.visible = false;
      lab.tube.add(this.sediment);
      lab.refractHide.push(this.sediment);
      var GRAIN = 64;
      this.grain = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), this.precipMat, GRAIN);
      this.grain.frustumCulled = false;
      this.grain.renderOrder = 28.5;
      this.grain.visible = false;
      lab.tube.add(this.grain);
      lab.refractHide.push(this.grain);
      this.grainSeed = [];
      for (var i = 0; i < GRAIN; i++) {
        this.grainSeed.push({
          a: Math.random() * 6.283, u: Math.sqrt(Math.random()),
          r: AF.rand(0.045, 0.105), y: AF.rand(0.0, 0.12), s: Math.random()
        });
      }

      /* ---------------- 黑色银粉 ---------------- */
      this.powderMat = new THREE.MeshStandardMaterial({
        color: AF.lin(0x0c0c0e), metalness: 0.25, roughness: 0.88, envMapIntensity: 0.20,
        transparent: true, opacity: 1
      });
      this.powderLayer = new THREE.Mesh(new THREE.BufferGeometry(), this.powderMat);
      this.powderLayer.renderOrder = 28.5;
      this.powderLayer.visible = false;
      lab.tube.add(this.powderLayer);
      lab.refractHide.push(this.powderLayer);
      var PGRAIN = 48;
      this.pgrain = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), this.powderMat, PGRAIN);
      this.pgrain.frustumCulled = false;
      this.pgrain.renderOrder = 28.5;
      this.pgrain.visible = false;
      lab.tube.add(this.pgrain);
      lab.refractHide.push(this.pgrain);
      this.pgrainSeed = [];
      for (var j = 0; j < PGRAIN; j++) {
        this.pgrainSeed.push({
          a: Math.random() * 6.283, u: Math.sqrt(Math.random()),
          r: AF.rand(0.035, 0.085), y: AF.rand(0.0, 0.18), s: Math.random()
        });
      }

      /* ---------------- 银镜 / 银粉层（长在试管内壁上） ---------------- */
      // 从外面看过去，银膜是"隔着玻璃看到的镜子"：正对机位的那一片管壁就是一面镜子。
      // 银镜从下往上长，上沿是一圈被噪声搅开的毛边；质量差时同一层变成粗糙发黑的银粉。
      this.mirrorU = {
        uTop: { value: 0 },
        uAmt: { value: 0 },
        uPowder: { value: 0 }
      };
      var mu = this.mirrorU;
      var mirrorMat = new THREE.MeshStandardMaterial({
        color: AF.lin(0xf4f2ec), metalness: 0.78, roughness: 0.20, envMapIntensity: 2.4,
        side: THREE.FrontSide, transparent: true, depthWrite: false
      });
      mirrorMat.onBeforeCompile = function (shader) {
        Object.keys(mu).forEach(function (k) { shader.uniforms[k] = mu[k]; });
        shader.vertexShader = "varying vec3 vMP;\n" +
          shader.vertexShader.replace("#include <begin_vertex>",
            "#include <begin_vertex>\n  vMP = position;");
        shader.fragmentShader = [
          "uniform float uTop; uniform float uAmt; uniform float uPowder;",
          "varying vec3 vMP;",
          "float mh(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }",
          "float mn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);",
          "  return mix(mix(mh(i), mh(i+vec2(1.0,0.0)), f.x), mix(mh(i+vec2(0.0,1.0)), mh(i+vec2(1.0,1.0)), f.x), f.y); }",
          shader.fragmentShader
        ].join("\n");
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <dithering_fragment>",
          [
            "#include <dithering_fragment>",
            "float _ang = atan(vMP.z, vMP.x);",
            "float _n1 = mn(vec2(_ang * 2.2, vMP.y * 0.9));",
            "float _n2 = mn(vec2(_ang * 7.0 + 3.1, vMP.y * 2.6));",
            "float _edge = 1.0 - smoothstep(uTop - 0.9, uTop + 0.25, vMP.y + (_n1 - 0.5) * 0.9 + (_n2 - 0.5) * 0.35);",
            "float _thick = mix(1.0, 0.55, smoothstep(0.0, max(0.5, uTop), vMP.y));",
            "float _a = clamp(uAmt * _edge * _thick * 1.25, 0.0, 1.0);",
            "float _pn = mn(vec2(_ang * 5.0 + 11.0, vMP.y * 4.0));",
            "float _pk = clamp(uPowder * (0.55 + 0.9 * _pn), 0.0, 1.0);",
            // 银镜是"隔着玻璃看到的镜子"：它把实验室里发亮的东西都映出来。
            // 环境贴图在水平方向大部分是暗的，纯金属反射会让银镜看起来发黑，
            // 所以补一层随高度渐变的银白底色（真实银镜在暗背景前也是亮的）。
            "vec3 _sil = gl_FragColor.rgb;",
            "float _up = smoothstep(0.0, max(0.5, uTop), vMP.y);",
            "_sil += vec3(0.30, 0.31, 0.33) * (0.62 + 0.38 * _n1) * (0.72 + 0.28 * _up);",
            "vec3 _blk = vec3(0.030, 0.030, 0.034) + _sil * 0.03;",
            "gl_FragColor.rgb = mix(_sil, _blk, _pk);",
            "gl_FragColor.a = _a * mix(1.0, 0.86, _pk);"
          ].join("\n")
        );
      };
      mirrorMat.customProgramCacheKey = function () { return "silmirror1"; };
      this.mirrorMat = mirrorMat;

      var mp = [];
      for (var y = 0.12; y <= 10.8; y += 0.12) mp.push([AF.tubeInnerR(y) - 0.012, y]);
      this.mirror = new THREE.Mesh(AF.lathe(mp, 56), mirrorMat);
      this.mirror.renderOrder = 27.5;      // 画在液体之前：银镜在管壁上，液体在它前面
      this.mirror.visible = false;
      lab.tube.add(this.mirror);

      /* ---------------- 水浴烧杯里的水 ---------------- */
      // 水浴里泡着试管：水的遮挡量要比普通液体低得多，否则试管里的银镜会被水"吃掉"。
      // 这里保留折射（背景照样被弯折），只把液体着色器里那一项遮挡量调低。
      this.bathMat = AF.liquidGlass(new THREE.MeshPhysicalMaterial({
        color: AF.lin(0x06090b), metalness: 0, roughness: 0.04, transparent: true, opacity: 0.20,
        envMapIntensity: 1.30, clearcoat: 0.3, clearcoatRoughness: 0.04, ior: 1.33,
        side: THREE.DoubleSide, depthWrite: false
      }), 0.9, 0.30, "0.94,0.98,0.99");
      (function (mat) {
        var inner = mat.onBeforeCompile;
        mat.onBeforeCompile = function (shader) {
          inner(shader);
          shader.fragmentShader = shader.fragmentShader.replace(
            "_a += _body * 0.84;", "_a += _body * 0.30;");
        };
        var key = mat.customProgramCacheKey ? mat.customProgramCacheKey() : "";
        mat.customProgramCacheKey = function () { return key + "_bath"; };
      })(this.bathMat);
      this.bathLiquid = this.staticLiquid(lab.beaker, AF.BK_INNER, 0.30, AF.Sim.BATH_LEVEL, this.bathMat);
      // 水浴里的水要画在试管内容物（银镜 27.5、试管液体 28）之前：
      // 试管是泡在水里的，水在试管后面那一半要先画，前半部分才不会把银镜盖掉。
      this.bathLiquid.renderOrder = 26;
      this.bathMen = this.staticMeniscus(lab.beaker, AF.BK_INNER, AF.Sim.BATH_LEVEL);

      /* ---------------- 废液缸里的废液 ---------------- */
      this.wasteLiquid = new THREE.Mesh(new THREE.BufferGeometry(), this.clearMat);
      this.wasteLiquid.renderOrder = 28;
      this.wasteLiquid.visible = false;
      lab.waste.add(this.wasteLiquid);

      /* ---------------- 滴管里的液柱 ---------------- */
      this.dropLiq = {};
      ["dropAg", "dropNH3", "dropCHO"].forEach(function (id) {
        var m = new THREE.Mesh(
          new THREE.CylinderGeometry(AF.DROPPER_R - 0.012, AF.DROPPER_R - 0.012, 1, 14, 1, false),
          this.clearMat);
        m.renderOrder = 28;
        m.visible = false;
        lab[id].add(m);
        this.dropLiq[id] = m;
      }, this);

      /* ---------------- 水浴上方的水汽 ---------------- */
      var STEAM = { pale: 0xf4f8fa, deep: 0xdbe3e8 };
      this.steamIn = AF.makeGasPair(lab.beaker,
        { pale: STEAM.pale, deep: STEAM.deep, sigma: 0.030, scale: 1.3 });
      this.steamOut = AF.makeGasPair(lab.beaker,
        { pale: STEAM.pale, deep: STEAM.deep, sigma: 0.050, scale: 1.7 });
      var plume = new THREE.CylinderGeometry(3.5, 3.1, 9.6, 24, 1, true);
      this.steamOut.back.geometry = plume;
      this.steamOut.front.geometry = plume;
      this.steamOut.back.position.set(0, AF.BK_H - 0.6 + 4.8, 0);
      this.steamOut.front.position.copy(this.steamOut.back.position);
      this.steamOut.back.renderOrder = 33;
      this.steamOut.front.renderOrder = 34;
      var bw = new THREE.Vector3();
      lab.beaker.updateWorldMatrix(true, false);
      lab.beaker.getWorldPosition(bw);
      [this.steamOut.u, this.steamOut.uf].forEach(function (u) {
        u.uRFix.value = 3.2;
        u.uRadial.value = 1;
        u.uWisp.value = 1;
        u.uAxis.value.set(bw.x, bw.z);
      });
      this.steamIn.back.visible = this.steamIn.front.visible = false;
      this.steamOut.back.visible = this.steamOut.front.visible = false;

      /* ---------------- 气泡 / 液滴材质 ---------------- */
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

      this.bBath = new BubblePool(lab.beaker, 70, bubbleMat, 8);

      /* ---------------- 下落的液滴 ---------------- */
      this.drops = [];
      for (var d = 0; d < 6; d++) {
        var dm = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), bubbleMat);
        dm.renderOrder = 38;
        dm.visible = false;
        scene.add(dm);
        this.drops.push({
          mesh: dm, alive: false, t: 0, dur: 0.42, r: 0.23,
          from: new THREE.Vector3(), to: new THREE.Vector3()
        });
      }
      this.dropSeed = 0;

      /* ---------------- 火焰 ---------------- */
      this.flameLight = new THREE.PointLight(0xffb070, 0, 34, 2.0);
      this.flameLight.position.set(0, AF.LAMP_WICK_Y + 1.6, 0);
      lab.lamp.add(this.flameLight);
      this.flameK = 0;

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
      this.last = { tubeH: -1, wasteV: -1, precip: -1, powder: -1, mirror: -1 };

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
      var L = this.last, lab = this.lab, C = this.C, t = this.time;

      /* ---- 试管倾斜时（倒液体、振荡）液面不再水平：液体交给液流表现 */
      var tilt = Math.abs(lab.tube.rotation.z) + Math.abs(lab.tube.rotation.x);
      var upright = tilt < 0.45;

      /* ---- 试管里的液体 */
      var th = sim.tubeHeight();
      if (Math.abs(th - L.tubeH) > 0.012) {
        L.tubeH = th;
        var g = th > 0.05 ? AF.liquidGeo(AF.TUBE_INNER, 0.09, th, 48) : null;
        this.tubeLiquid.geometry.dispose();
        this.tubeLiquid.geometry = g || new THREE.BufferGeometry();
        var rm = AF.tubeInnerR(th);
        this.rebuildMeniscus(this.tubeMen, rm);
        this.tubeMen.position.y = th;
      }
      this.tubeLiquid.visible = th > 0.05 && upright;
      this.tubeMen.visible = th > 0.10 && upright;

      /* ---- 液体颜色：Ag₂O 沉淀让它变棕黑浑浊，银粉让它发黑 */
      var pk = AF.clamp(sim.precipK, 0, 1);
      var pw = AF.clamp(sim.powder, 0, 1);
      var turbid = AF.clamp(pk * 1.15 + pw * 0.85, 0, 1);
      this.tubeMat.userData.tintU.uTint.value.copy(C.white).lerp(C.brown, pk * 0.95);
      this.tubeMat.userData.tintU.uScat.value = 0.015 + 0.42 * turbid;

      /* ---- 沉淀层 + 颗粒：沉在试管底部 */
      var nShow = Math.round(AF.clamp(sim.precipK, 0, 1) * this.grainSeed.length);
      if (nShow !== L.precip) {
        L.precip = nShow;
        this.buildSediment(this.sediment, 0.09 + 0.22 + 0.52 * pk);
        var m4 = new THREE.Matrix4();
        var yBase = 0.09 + 0.22 + 0.52 * pk;
        for (var k = 0; k < this.grainSeed.length; k++) {
          var s = this.grainSeed[k];
          if (k >= nShow) { m4.makeScale(0, 0, 0); this.grain.setMatrixAt(k, m4); continue; }
          var rr = s.u * (AF.tubeInnerR(yBase) - 0.07);
          var yy = yBase + s.y * (0.4 + 0.6 * pk);
          m4.makeScale(s.r, s.r * 0.7, s.r);
          m4.setPosition(Math.cos(s.a) * rr, yy, Math.sin(s.a) * rr);
          this.grain.setMatrixAt(k, m4);
        }
        this.grain.instanceMatrix.needsUpdate = true;
      }
      this.sediment.visible = nShow > 0 && upright;
      this.grain.visible = nShow > 0 && upright;

      /* ---- 银粉层 + 颗粒 */
      var pShow = Math.round(AF.clamp(sim.powder, 0, 1) * this.pgrainSeed.length);
      if (pShow !== L.powder) {
        L.powder = pShow;
        this.buildSediment(this.powderLayer, 0.09 + 0.18 + 0.45 * pw);
        var pm = new THREE.Matrix4();
        var yb = 0.09 + 0.18 + 0.45 * pw;
        for (var q = 0; q < this.pgrainSeed.length; q++) {
          var ps = this.pgrainSeed[q];
          if (q >= pShow) { pm.makeScale(0, 0, 0); this.pgrain.setMatrixAt(q, pm); continue; }
          var pr = ps.u * (AF.tubeInnerR(yb) - 0.06);
          var py = yb + ps.y * (0.5 + 0.5 * pw);
          pm.makeScale(ps.r, ps.r * 0.75, ps.r);
          pm.setPosition(Math.cos(ps.a) * pr, py, Math.sin(ps.a) * pr);
          this.pgrain.setMatrixAt(q, pm);
        }
        this.pgrain.instanceMatrix.needsUpdate = true;
      }
      this.powderLayer.visible = pShow > 0 && upright;
      this.pgrain.visible = pShow > 0 && upright;

      /* ---- 银镜：管壁上的沉积层（质量差时同一层变成黑色银粉） */
      var dep = sim.nAgMax() > 0 ? (sim.nMirror + sim.nPowder) / sim.nAgMax() : 0;
      dep = AF.clamp(dep, 0, 1);
      this.mirrorU.uTop.value = 0.8 + 8.7 * Math.pow(dep, 0.7);
      this.mirrorU.uAmt.value = AF.smooth(0.0, 0.16, dep);
      this.mirrorU.uPowder.value = AF.clamp(1 - sim.mirrorQ, 0, 1);
      this.mirror.visible = dep > 0.004;

      /* ---- 废液缸 */
      var wv = sim.vWaste;
      if (Math.abs(wv - L.wasteV) > 1e-7) {
        L.wasteV = wv;
        var wh = wv > 1e-7 ? AF.heightForVol(AF.WB_INNER, wv / 1.953125) : 0;
        var wg = wh > 0.32 ? AF.liquidGeo(AF.WB_INNER, 0.30, wh, 40) : null;
        this.wasteLiquid.geometry.dispose();
        this.wasteLiquid.geometry = wg || new THREE.BufferGeometry();
        this.wasteLiquid.visible = !!wg;
      }

      /* ---- 滴管里的液柱 */
      var area = Math.PI * Math.pow(AF.DROPPER_R - 0.012, 2);
      var fills = { dropAg: sim.dropFill.ag, dropNH3: sim.dropFill.nh3, dropCHO: sim.dropFill.cho };
      for (var id in this.dropLiq) {
        var col = this.dropLiq[id], f = fills[id] || 0;
        var h = f / area;
        col.visible = f > 0.02;
        if (col.visible) {
          col.scale.set(1, h, 1);
          col.position.y = 1.45 + h / 2;
        }
      }

      /* ---- 水浴：水汽 + 沸腾气泡 */
      var st = sim.steam;
      this.steamIn.back.visible = this.steamIn.front.visible = st > 0.02;
      this.steamOut.back.visible = this.steamOut.front.visible = st > 0.02;
      if (st > 0.02) {
        this.setGas(this.steamIn, AF.BK_INNER, AF.Sim.BATH_LEVEL + 0.05, AF.BK_H - 0.15, st * 0.5);
        [this.steamOut.u, this.steamOut.uf].forEach(function (u) {
          u.uAmt.value = st * 0.62;
          u.uBase.value = lab.beaker.position.y + AF.BK_H - 0.6;
          u.uTop.value = lab.beaker.position.y + AF.BK_H + 9.0;
          u.uTime.value = t;
        });
        this.steamIn.u.uTime.value = this.steamIn.uf.uTime.value = t;
      }

      var by = AF.Sim.BATH_LEVEL;
      this.emit(this.bBath, dt, sim.bubBath * 26, function () {
        var a = Math.random() * 6.283, rr = Math.sqrt(Math.random()) * 3.0;
        var br = bubR(0.08, 0.26);
        return [Math.cos(a) * rr, 0.45, Math.sin(a) * rr, br, bubV(br, 0.08, 0.26, 2.4, 5.0)];
      });
      this.bBath.step(dt, by, function (y) { return AF.beakerInnerR(y); });

      /* ---- 下落的液滴 */
      for (var i = 0; i < this.drops.length; i++) {
        var d = this.drops[i];
        if (!d.alive) continue;
        d.t += dt;
        var kk = d.t / d.dur;
        if (kk >= 1) { d.alive = false; d.mesh.visible = false; continue; }
        var e = kk * kk;                       // 加速下落
        d.mesh.position.lerpVectors(d.from, d.to, e);
        var sx = d.r * (1 - 0.22 * kk), sy = d.r * (1 + 0.30 * kk);
        d.mesh.scale.set(sx, sy, sx);
      }

      /* ---- 火焰 */
      var fk = AF.damp(this.flameK, sim.lampOn ? 1 : 0, sim.lampOn ? 5 : 7, dt);
      this.flameK = fk;
      var fl = lab.lamp.userData.flame, co = lab.lamp.userData.core;
      fl.visible = fk > 0.02;
      co.visible = fk > 0.02;
      if (fl.visible) {
        var jt = 1 + 0.06 * Math.sin(t * 15.7) + 0.03 * Math.sin(t * 31.3);
        fl.material.uniforms.uOpacity.value = 0.62 * fk;
        co.material.uniforms.uOpacity.value = 0.40 * fk;
        fl.scale.set(1, (0.55 + 0.45 * fk) * jt, 1);
        co.scale.set(1, 0.6 + 0.4 * fk, 1);
        this.flameLight.intensity = 1.05 * fk * (1 + 0.22 * Math.sin(t * 15.7) + 0.10 * Math.sin(t * 31.3));
      } else {
        this.flameLight.intensity = 0;
      }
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

    // 试管底部的一层粉末：贴着内壁的旋转体，顶面略微隆起
    buildSediment: function (mesh, yTop) {
      var pts = [[0.0005, 0.09]], n = 8, i;
      for (i = 1; i <= n; i++) {
        var y = 0.09 + (yTop - 0.09) * (i / n);
        pts.push([Math.max(0.02, AF.tubeInnerR(y) - 0.014), y]);
      }
      var rTop = AF.tubeInnerR(yTop) - 0.014;
      pts.push([rTop * 0.74, yTop + 0.07]);
      pts.push([rTop * 0.40, yTop + 0.12]);
      pts.push([0.0005, yTop + 0.14]);
      mesh.geometry.dispose();
      mesh.geometry = AF.lathe(pts, 40);
    },

    /* -------------------------------------------------- 液滴 */
    spawnDrop: function (from, to, r, dur) {
      var d = this.drops[this.dropSeed % this.drops.length];
      this.dropSeed++;
      d.alive = true;
      d.t = 0;
      d.dur = dur || 0.42;
      d.r = r || 0.23;
      d.from.copy(from);
      d.to.copy(to);
      d.mesh.position.copy(from);
      d.mesh.scale.set(d.r, d.r, d.r);
      d.mesh.visible = true;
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
      this.last.tubeH = -1; this.last.wasteV = -1;
      this.last.precip = -1; this.last.powder = -1;
      this.tubeLiquid.visible = false;
      this.tubeMen.visible = false;
      this.grain.visible = false;
      this.sediment.visible = false;
      this.pgrain.visible = false;
      this.powderLayer.visible = false;
      this.mirror.visible = false;
      this.wasteLiquid.visible = false;
      this.steamIn.back.visible = this.steamIn.front.visible = false;
      this.steamOut.back.visible = this.steamOut.front.visible = false;
      this.bBath.clear();
      for (var i = 0; i < this.drops.length; i++) {
        this.drops[i].alive = false;
        this.drops[i].mesh.visible = false;
      }
      for (var id in this.dropLiq) this.dropLiq[id].visible = false;
      this.stream.visible = false;
      this.flameK = 0;
    }
  };

})(window.AF);
