/* vfx.js — 现象：液体颜色、沸腾气泡、杯口白汽、内壁水珠、火焰、倒水液流、滴管液滴、
   丁达尔光路（空气里的光束、液体里的散射光路、杯壁上的光点）以及可移动器材的接触阴影。
   所有现象都只读 sim 的状态，不自己另算一套。 */
window.AF = window.AF || {};
(function (AF) {
  "use strict";

  var _m4 = new THREE.Matrix4();
  var _v1 = new THREE.Vector3();
  var _v2 = new THREE.Vector3();
  var _v3 = new THREE.Vector3();
  var _q = new THREE.Quaternion();
  var _up = new THREE.Vector3(0, 1, 0);

  /* ------------------------------------------------------------ 气泡粒子池
     真实的气泡不是一串等大、等速、直线上浮的小球：
       · 尺寸是偏态分布 —— 绝大多数很小，偶尔冒出一个大的
       · 上升速度随尺寸变大
       · 路径不直：气泡尾流左右摆动，越大摆得越开（之字形上升）
       · 形状不是球：大于 1 mm 的气泡被压成扁球，并且上下振荡
       · 到液面不会凭空消失：先贴在水面上摊开、变薄，然后破裂并留下一圈涟漪
       · 沸腾时气泡在上升途中还会长大（grow） */
  function BubblePool(parent, n, mat, rippleN) {
    this.mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), mat, n);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 38;
    parent.add(this.mesh);
    this.p = [];
    var zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (var i = 0; i < n; i++) {
      this.p.push({ alive: false, pop: -1, x0: 0, z0: 0, x: 0, y: 0, z: 0, vy: 0, r: 0, grow: 0,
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

  BubblePool.prototype.spawn = function (x, y, z, r, vy, grow) {
    var b = this.p[this.seed % this.p.length];
    this.seed++;
    b.alive = true;
    b.pop = -1;
    b.x0 = x; b.z0 = z; b.x = x; b.z = z;
    b.y = y; b.y0 = y;
    b.r = r; b.vy = vy; b.grow = grow || 0;
    b.ph = Math.random() * 6.283;
    b.ph2 = Math.random() * 6.283;
    b.fr = AF.rand(5.2, 9.4);
    b.amp = r * AF.rand(0.55, 1.9);
    b.sq = AF.rand(0.05, 0.17);
    b.sqF = AF.rand(7.5, 13.5);
    b.sqP = Math.random() * 6.283;
  };

  BubblePool.prototype.ripple = function (x, z, r) {
    if (!this.ring) return;
    var rp = this.rp[this.rseed % this.rp.length];
    this.rseed++;
    rp.t = 0; rp.x = x; rp.z = z; rp.r = r;
  };

  BubblePool.prototype.step = function (dt, topY, rAt) {
    this.topY = topY;
    var POP = 0.12;
    for (var i = 0; i < this.p.length; i++) {
      var b = this.p[i], sx = 0, sy = 0, py = b.y;
      var R = b.r * (1 + b.grow * Math.max(0, b.y - b.y0));
      if (b.alive) {
        if (b.pop < 0) {
          b.y += b.vy * dt;
          b.ph += dt * b.fr;
          b.ph2 += dt * b.fr * 0.83;
          // 之字形上升：离开生成点越远，摆动越放开
          var k = AF.clamp((b.y - b.y0) / 3.2, 0, 1);
          b.x = b.x0 + Math.sin(b.ph) * b.amp * (0.30 + 0.70 * k);
          b.z = b.z0 + Math.cos(b.ph2) * b.amp * (0.30 + 0.70 * k);
          if (rAt) {
            var rr = rAt(b.y) - R - 0.04;
            var d = Math.hypot(b.x, b.z);
            if (rr > 0.02 && d > rr) { var kk = rr / d; b.x *= kk; b.z *= kk; b.x0 *= kk; b.z0 *= kk; }
          }
          if (b.y >= topY - R * 0.55) { b.pop = 0; b.y = topY - R * 0.45; }
          else if (R < 0.007) { b.alive = false; }      // 缩没了：重新溶回水里，不留水花
        } else {
          b.pop += dt;
          if (b.pop >= POP) {
            b.alive = false;
            this.ripple(b.x, b.z, R);
          }
        }
      }
      if (b.alive) {
        var e = b.sq * Math.sin(b.ph * b.sqF / b.fr + b.sqP);
        sx = R * (1 + e); sy = R * (1 - 1.25 * e);
        py = b.y;
        if (b.pop >= 0) {
          // 贴在水面上摊开、变薄
          var pk = b.pop / POP;
          sx = R * (1.05 + 1.9 * pk);
          sy = R * 0.50 * (1 - pk) + 0.004;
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

  /* ------------------------------------------------------ 加色发光材质（光束 / 光路 / 光点） */
  function glowMat(bodyPow, gain) {
    return new THREE.ShaderMaterial({
      uniforms: {
        uCol: { value: new THREE.Color(1, 1, 1) },
        uInt: { value: 0 },
        uGain: { value: gain === undefined ? 1 : gain }
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: [
        "varying vec3 vN; varying vec3 vV;",
        "void main() {",
        "  vN = normalize(normalMatrix * normal);",
        "  vec4 mv = modelViewMatrix * vec4(position, 1.0);",
        "  vV = normalize(-mv.xyz);",
        "  gl_Position = projectionMatrix * mv;",
        "}"
      ].join("\n"),
      fragmentShader: [
        "uniform vec3 uCol; uniform float uInt; uniform float uGain;",
        "varying vec3 vN; varying vec3 vV;",
        "void main() {",
        "  float body = pow(abs(dot(normalize(vN), normalize(vV))), " + bodyPow.toFixed(2) + ");",
        "  gl_FragColor = vec4(uCol * (uInt * uGain * (0.22 + 0.78 * body)), 1.0);",
        "}"
      ].join("\n")
    });
  }

  /* 沿 +x 的单位长度圆管（x ∈ [0,1]），用 scale.x 拉长 */
  function beamGeo(r, radial, seg) {
    var g = new THREE.CylinderGeometry(r, r, 1, radial, seg || 1, true);
    g.rotateZ(-Math.PI / 2);
    g.translate(0.5, 0, 0);
    return g;
  }

  /* ===================================================================== */
  AF.VFX = {
    build: function (scene, M, lab) {
      this.M = M;
      this.lab = lab;
      this.time = 0;
      var G = AF.G, H = AF.H;

      var C = {
        clear: new THREE.Vector3(0.95, 0.98, 0.99),
        yellow: new THREE.Vector3(0.97, 0.84, 0.44),      // 未水解的 Fe³⁺
        brown: new THREE.Vector3(0.44, 0.115, 0.036),    // Fe(OH)₃ 胶体：红褐色，不是橙色
        bodyCol: new THREE.Vector3(0.27, 0.052, 0.018),  // 胶体粒子散射回来的光
        bodyFloc: new THREE.Vector3(0.42, 0.12, 0.04),   // 聚沉后颗粒更大、更浑
        laser: {
          red: AF.lin(0xff2412),
          green: AF.lin(0x35ff58),
          violet: AF.lin(0x8a4cff)
        }
      };
      this.C = C;

      /* ---------------- 弯月面材质 ----------------
         弯月面是液面与器壁交界处被表面张力拉起来的一圈亮边 —— 液体最容易被认出来的特征 */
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
            "float _fr = pow(1.0 - clamp(_ndv, 0.0, 1.0), 3.0);",
            "float _sp = max(_c.r, max(_c.g, _c.b));",
            "gl_FragColor = vec4(_c, clamp(_a0 + _sp * 0.90 + _fr * 0.16, 0.0, 0.90));"
          ].join("\n")
        );
      };
      this.surfMat.customProgramCacheKey = function () { return "pliqsurf"; };

      /* ---------------- 四只烧杯的弯月面 ---------------- */
      this.men = {};
      ["prep", "nacl", "cuso4", "water"].forEach(function (k) {
        var b = lab[k];
        var g = new THREE.Group();
        g.visible = false;
        b.add(g);
        this.men[k] = { g: g, y: -1, b: b };
      }, this);

      /* ---------------- 聚沉后杯底的沉淀 ---------------- */
      this.sed = new THREE.Mesh(new THREE.BufferGeometry(), M.sediment);
      this.sed.renderOrder = 28.5;
      this.sed.visible = false;
      lab.prep.add(this.sed);
      lab.refractHide.push(this.sed);
      this.sedK = -1;

      /* ---------------- 气泡 ----------------
         气泡不是玻璃件：它在液体里，中心几乎全透，靠边缘那圈全反射的亮环和
         亮环内侧的暗带显形。漫反射色必须接近黑。 */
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
      this.bPrep = new BubblePool(lab.prep, 150, bubbleMat, 16);

      /* ---------------- 杯口白汽 ----------------
         水汽没有容器约束：按羽流衰减，絮状由噪声决定，形体由密度决定而不是由网格决定。 */
      this.steam = AF.makeGasPair(lab.prep,
        { pale: 0xffffff, deep: 0xdfe7ec, sigma: 0.030, scale: 1.55 });
      this.steam.back.geometry = this.steam.front.geometry =
        new THREE.SphereGeometry(4.4, 24, 16);
      this.steam.back.position.set(0, AF.SB_H + 4.2, 0);
      this.steam.front.position.copy(this.steam.back.position);
      this.steam.back.renderOrder = 33;
      this.steam.front.renderOrder = 34;
      this.steam.back.visible = this.steam.front.visible = false;
      [this.steam.u, this.steam.uf].forEach(function (u) {
        u.uRFix.value = 3.1;
        u.uRadial.value = 1;
        u.uWisp.value = 1;
      });

      /* ---------------- 内壁水珠 ----------------
         水珠是贴在器壁上的小凸透镜：中心几乎全透明，边缘因全反射发亮，
         另有一处高光。用不透明的白球会看着像飘在空中的气泡。 */
      var WD = 64;
      var dropMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendEquation: THREE.AddEquation,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        blendSrcAlpha: THREE.OneFactor,
        blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
        vertexShader: [
          "varying vec3 vN; varying vec3 vV;",
          "void main() {",
          "  mat3 im = mat3(instanceMatrix);",
          "  vec3 s2 = vec3(dot(im[0], im[0]), dot(im[1], im[1]), dot(im[2], im[2]));",
          "  vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);",
          "  vN = normalize(normalMatrix * (im * (normal / s2)));",
          "  vV = normalize(-mv.xyz);",
          "  gl_Position = projectionMatrix * mv;",
          "}"
        ].join("\n"),
        fragmentShader: [
          "varying vec3 vN; varying vec3 vV;",
          "void main() {",
          "  vec3 n = normalize(vN), v = normalize(vV);",
          "  float ndv = clamp(dot(n, v), 0.0, 1.0);",
          "  float rim = pow(1.0 - ndv, 2.2);",
          "  float spec = pow(max(dot(n, normalize(vec3(-0.42, 0.60, 0.68))), 0.0), 70.0);",
          "  float band = smoothstep(0.62, 0.96, 1.0 - ndv) * 0.34;",
          "  vec3 c = vec3(0.80, 0.89, 0.93) * rim * 0.50 + vec3(1.0) * spec * 1.5;",
          "  gl_FragColor = vec4(c, clamp(0.04 + rim * 0.52 + band + spec, 0.0, 0.92));",
          "}"
        ].join("\n")
      });
      this.wd = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), dropMat, WD);
      this.wd.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.wd.frustumCulled = false;
      this.wd.renderOrder = 29;
      lab.prep.add(this.wd);
      this.wdSeed = [];
      for (var i = 0; i < WD; i++) {
        this.wdSeed.push({
          a: Math.random() * 6.283,
          u: Math.pow(Math.random(), 0.72),          // 靠近杯口更密
          r: 0.03 + 0.085 * Math.pow(Math.random(), 2.4),
          thr: AF.rand(0.02, 0.92)
        });
        this.wd.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0));
      }

      /* ---------------- 火焰 ---------------- */
      this.flameLight = new THREE.PointLight(0xffb070, 0, 34, 2.0);
      this.flameLight.position.set(0, AF.LAMP_WICK_Y + 1.6, 0);
      lab.lamp.add(this.flameLight);
      this.flameK = 0;

      /* ---------------- 倒水液流 ---------------- */
      this.streamMat = new THREE.MeshPhysicalMaterial({
        color: AF.lin(0xdcecf2), transparent: true, opacity: 0.42, roughness: 0.03,
        metalness: 0, clearcoat: 1, envMapIntensity: 1.6, depthWrite: false
      });
      this.stream = new THREE.Mesh(
        new THREE.CylinderGeometry(0.13, 0.13, 1, 10, 1, false), this.streamMat);
      this.stream.renderOrder = 36;
      this.stream.visible = false;
      scene.add(this.stream);

      /* ---------------- 滴管液滴 ----------------
         饱和 FeCl₃ 溶液是深棕黄色的，液滴在尖嘴上先慢慢长大，脱离后按自由落体下落。 */
      this.dropMat = new THREE.MeshPhysicalMaterial({
        color: AF.lin(0x8a4a0c), roughness: 0.08, metalness: 0,
        clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.8
      });
      this.dropMesh = new THREE.InstancedMesh(
        new THREE.SphereGeometry(1, 12, 10), this.dropMat, 8);
      this.dropMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.dropMesh.frustumCulled = false;
      this.dropMesh.renderOrder = 36;
      scene.add(this.dropMesh);
      for (var d = 0; d < 8; d++) {
        this.dropMesh.setMatrixAt(d, new THREE.Matrix4().makeScale(0, 0, 0));
      }
      this.drops = [];

      /* ---------------- 丁达尔光路 ----------------
         空气里的光束极淡（只有灰尘散射），液体里的散射光路才是主角，
         每只被光束穿过的烧杯在内壁上还有一个光点。 */
      this.airGeo = beamGeo(0.055, 10, 96);
      this.airInt = new THREE.Float32BufferAttribute(
        new Float32Array(this.airGeo.attributes.position.count), 1);
      this.airGeo.setAttribute("aInt", this.airInt);
      this.airMat = new THREE.ShaderMaterial({
        uniforms: { uCol: { value: new THREE.Color(1, 1, 1) }, uGain: { value: 1 } },
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: [
          "attribute float aInt;",
          "varying float vI; varying vec3 vN; varying vec3 vV;",
          "void main() {",
          "  vI = aInt;",
          "  vN = normalize(normalMatrix * normal);",
          "  vec4 mv = modelViewMatrix * vec4(position, 1.0);",
          "  vV = normalize(-mv.xyz);",
          "  gl_Position = projectionMatrix * mv;",
          "}"
        ].join("\n"),
        fragmentShader: [
          "uniform vec3 uCol; uniform float uGain;",
          "varying float vI; varying vec3 vN; varying vec3 vV;",
          "void main() {",
          "  float body = pow(abs(dot(normalize(vN), normalize(vV))), 0.70);",
          "  gl_FragColor = vec4(uCol * (vI * uGain * (0.22 + 0.78 * body)), 1.0);",
          "}"
        ].join("\n")
      });
      this.airBeam = new THREE.Mesh(this.airGeo, this.airMat);
      this.airBeam.renderOrder = 36;
      this.airBeam.frustumCulled = false;
      this.airBeam.visible = false;
      scene.add(this.airBeam);

      var Ri = AF.sbInnerR(H.laserY);
      this.tracks = {};
      ["prep", "nacl", "cuso4", "water"].forEach(function (k) {
        var b = lab[k];
        var core = new THREE.Mesh(beamGeo(0.060, 10, 1), glowMat(0.55, 1.35));
        core.scale.set(Ri * 2, 1, 1);
        core.position.set(-Ri, H.laserY, 0);
        core.renderOrder = 36;
        core.visible = false;
        b.add(core);
        var halo = new THREE.Mesh(beamGeo(0.20, 18, 1), glowMat(2.0, 0.42));
        halo.scale.set(Ri * 2, 1, 1);
        halo.position.set(-Ri, H.laserY, 0);
        halo.renderOrder = 36;
        halo.visible = false;
        b.add(halo);
        var dot = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), glowMat(1.2, 1.6));
        dot.scale.set(0.05, 0.17, 0.17);
        dot.position.set(Ri - 0.05, H.laserY, 0);
        dot.renderOrder = 36;
        dot.visible = false;
        b.add(dot);
        this.tracks[k] = { core: core, halo: halo, dot: dot, Ri: Ri };
      }, this);

      // 出光口的一点亮光
      this.apGlow = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), glowMat(1.2, 1.4));
      this.apGlow.position.set(0, -0.04, 0);
      this.apGlow.renderOrder = 36;
      this.apGlow.visible = false;
      lab.laser.add(this.apGlow);

      // 光束照进胶体时把周围染红
      this.beamLight = new THREE.PointLight(0xff2412, 0, 16, 2.0);
      scene.add(this.beamLight);

      /* ---------------- 可移动器材的接触阴影 ---------------- */
      this.dyn = [];
      var DYN = [
        { id: "dw", w: 3.6, d: 3.6, k: 0.50, y0: 0 },
        { id: "fecl3", w: 3.6, d: 3.6, k: 0.50, y0: 0 },
        { id: "dropper", w: 9.5, d: 1.7, k: 0.30, y0: 0, wr: 1.8, dr: 1.8 },
        { id: "rod", w: 10.5, d: 1.2, k: 0.22, y0: 0, wr: 1.2, dr: 1.2 },
        { id: "laser", w: 7.2, d: 1.7, k: 0.28, y0: 0, wr: 1.8, dr: 1.8 },
        { id: "lampCap", w: 2.1, d: 2.1, k: 0.40, y0: 0 }
      ];
      DYN.forEach(function (o) {
        var sh = AF.contactShadow(o.w, o.d, o.k);
        sh.rotation.order = "YXZ";
        sh.position.y = 0.012;
        lab.root.add(sh);
        this.dyn.push({ o: o, sh: sh, obj: lab[o.id] });
      }, this);

      // 制备烧杯端下铁架台后落在台面上的影子
      this.prepShadow = AF.contactShadow(3.4, 3.4, 0.50);
      this.prepShadow.position.set(G.rowX[0], 0.012, G.rowZ);
      this.prepShadow.visible = false;
      lab.root.add(this.prepShadow);

      this.last = { level: -1 };
      return this;
    },

    /* -------------------------------------------------------- 构造辅助 */
    meniscusRing: function (r) {
      var m = new THREE.Mesh(
        new THREE.TorusGeometry(Math.max(0.2, r - 0.016), 0.062, 8, 64), this.menMat);
      m.rotation.x = -Math.PI / 2;
      m.renderOrder = 29;
      return m;
    },

    surfaceDisc: function (r) {
      var d = new THREE.Mesh(
        new THREE.CircleGeometry(Math.max(0.2, r - 0.016), 64), this.surfMat);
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

    syncMeniscus: function (k) {
      var m = this.men[k];
      var y = m.b.userData.levelY;
      if (y === undefined) y = -1;
      if (y === m.y) return;
      m.y = y;
      if (y < 0) { m.g.visible = false; return; }
      this.rebuildMeniscus(m.g, AF.sbInnerR(y));
      m.g.position.y = y;
      m.g.visible = true;
    },

    /* ---------------------------------------------------------- 每帧更新 */
    update: function (dt, sim) {
      this.time += dt;
      var t = this.time, lab = this.lab, C = this.C;

      /* ---- 液体体积与弯月面 */
      lab.prep.userData.setVol(sim.volume());
      lab.dropper.userData.setLevel(sim.dropperLevel);
      lab.dw.userData.setVol(85 - sim.water);
      this.syncMeniscus("prep");
      this.syncMeniscus("nacl");
      this.syncMeniscus("cuso4");
      this.syncMeniscus("water");

      /* ---- 液体颜色：清水 → 未水解的 Fe³⁺ 黄色 → 红褐色胶体 → 聚沉后浑浊 */
      var yel = AF.clamp(sim.drops * 0.25, 0, 1) * (1 - 0.92 * sim.colloid);
      var col = sim.colloid;
      var u = lab.prep.userData.liq.material.userData;
      u.uTint.value.copy(C.clear).lerp(C.yellow, yel).lerp(C.brown, col);
      u.uBody.value.copy(C.bodyCol).multiplyScalar(col)
        .add(_v1.copy(C.bodyFloc).multiplyScalar(sim.floc * 0.9));
      u.uTurb.value = sim.floc * 0.50;

      /* ---- 聚沉：杯底的沉淀层 */
      var sk = Math.round(sim.floc * 40) / 40;
      if (sk !== this.sedK) {
        this.sedK = sk;
        var sg = sk > 0.02 ? AF.sbLiquidGeo(AF.SB_DOME_Y + 0.04 + sk * 0.42) : null;
        this.sed.visible = !!sg;
        if (sg) {
          this.sed.geometry.dispose();
          this.sed.geometry = sg;
        }
      }

      /* ---- 气泡：沸腾前杯底的小气泡 → 沸腾时的大气泡 */
      var levelY = lab.prep.userData.levelY;
      var hasWater = levelY > 0;
      // 气泡从内底表面冒出来：内底中心比靠壁处高 0.1 cm，得跟着拱面走，
      // 否则正中一圈气泡会生在玻璃里面。
      var rb = AF.sbInnerR(0.45) * 0.90;
      var domeY = function (rr) {
        var t = rr / 2.50;
        return AF.SB_BOTTOM_Y + 0.10 * (1 - t * t) + 0.04;
      };
      var pre = hasWater ? sim.preBoil : 0;
      var boil = hasWater ? sim.boil : 0;
      var self = this;
      this.emit(this.bPrep, dt, pre * 70 + boil * 62, function () {
        var a = Math.random() * 6.283, rr = Math.sqrt(Math.random()) * rb;
        var big = Math.random() < boil * 0.75;
        var r = big ? bubR(0.08, 0.28) : bubR(0.045, 0.10 + 0.08 * pre);
        // 沸腾前的小气泡是溶在水里的空气：往上走水温变低，气体重新溶解，
        // 所以越往上越小，多数到不了液面；沸腾后的气泡是水蒸气，越往上越大。
        return [Math.cos(a) * rr, domeY(rr), Math.sin(a) * rr, r,
                bubV(r, 0.02, 0.24, 1.6, 5.2), big ? AF.rand(0.10, 0.34) : AF.rand(-0.24, -0.10)];
      });
      if (hasWater) {
        this.bPrep.step(dt, levelY, function (y) { return AF.sbInnerR(y); });
      } else {
        this.bPrep.step(dt, AF.SB_DOME_Y + 0.4, null);
      }

      /* ---- 杯口白汽 */
      var sAmt = hasWater ? AF.clamp(sim.steam, 0, 1) : 0;
      var pw = lab.prep.getWorldPosition(_v2);
      var mouth = pw.y + AF.SB_H;
      this.steam.back.visible = this.steam.front.visible = sAmt > 0.02;
      [this.steam.u, this.steam.uf].forEach(function (uu) {
        uu.uAmt.value = sAmt;
        uu.uBase.value = mouth - 0.3;
        uu.uTop.value = mouth + 8.6;
        uu.uAxis.value.set(pw.x, pw.z);
        uu.uTime.value = t;
      });

      /* ---- 内壁水珠：液面以上、杯口以下，随沸腾逐渐出现 */
      var wdK = sim.wallDrops;
      for (var i = 0; i < this.wdSeed.length; i++) {
        var s = this.wdSeed[i];
        var g = AF.clamp((wdK - s.thr) / 0.22, 0, 1);
        if (g <= 0 || !hasWater) { _m4.makeScale(0, 0, 0); }
        else {
          var yy = AF.lerp(levelY + 0.32, AF.SB_H - 0.42, s.u);
          var Ri2 = AF.sbInnerR(yy) - 0.02;
          _q.setFromAxisAngle(_up, -s.a + Math.PI / 2);
          _m4.compose(_v1.set(Math.cos(s.a) * Ri2, yy, Math.sin(s.a) * Ri2), _q,
            _v3.set(s.r * g, s.r * 1.3 * g, s.r * 0.5 * g));
        }
        this.wd.setMatrixAt(i, _m4);
      }
      this.wd.instanceMatrix.needsUpdate = true;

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
        this.flameLight.intensity =
          1.05 * fk * (1 + 0.22 * Math.sin(t * 15.7) + 0.10 * Math.sin(t * 31.3));
      } else {
        this.flameLight.intensity = 0;
      }

      /* ---- 滴管液滴 */
      this.stepDrops(dt);

      /* ---- 丁达尔光路 */
      this.updateBeam(sim);

      /* ---- 接触阴影 */
      for (var n = 0; n < this.dyn.length; n++) {
        var d = this.dyn[n];
        d.obj.getWorldPosition(_v1);
        var k2 = AF.clamp(1 - (_v1.y - d.o.y0) / 16, 0, 1);
        d.sh.visible = k2 > 0.02;
        d.sh.position.x = _v1.x;
        d.sh.position.z = _v1.z;
        d.sh.material.opacity = d.o.k * k2;
        if (d.o.wr) {
          var ax = _v2.set(0, 1, 0).applyQuaternion(d.obj.getWorldQuaternion(_q));
          var horiz = Math.abs(ax.y) < 0.55;
          if (horiz) {
            d.sh.rotation.y = Math.atan2(-ax.z, ax.x);
            d.sh.scale.set(1, 1, 1);
          } else {
            d.sh.rotation.y = 0;
            d.sh.scale.set(d.o.wr / d.o.w, 1, d.o.dr / d.o.d);
          }
        }
      }
      var onBench = lab.prep.position.y < 1.0;
      this.prepShadow.visible = onBench;
      if (onBench) {
        this.prepShadow.position.x = lab.prep.position.x;
        this.prepShadow.position.z = lab.prep.position.z;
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
        pool.spawn(v[0], v[1], v[2], v[3], v[4], v[5]);
      }
    },

    /* ---------------------------------------------------------- 滴管液滴 */
    // 在尖嘴处挂一滴：先长大 0.45 s，脱离后按 g = 981 cm/s² 自由落体，落到液面时回调
    drip: function (tip, surfaceY, onLand) {
      if (this.drops.length >= 8) return;
      this.drops.push({ x: tip.x, y: tip.y, z: tip.z, t: 0, yy: tip.y, vy: 0,
                        fall: false, surf: surfaceY, onLand: onLand });
    },

    stepDrops: function (dt) {
      var G = 981;
      for (var i = this.drops.length - 1; i >= 0; i--) {
        var d = this.drops[i];
        d.t += dt;
        if (!d.fall) {
          var k = Math.min(1, d.t / 0.45);
          var r = 0.05 + 0.09 * k;
          _m4.makeScale(r, r * 1.25, r);
          _m4.setPosition(d.x, d.y - r * 0.9, d.z);
          if (k >= 1) { d.fall = true; d.yy = d.y - r * 1.4; d.vy = 0; }
        } else {
          d.vy += G * dt;
          d.yy -= d.vy * dt;
          if (d.yy <= d.surf) {
            if (d.onLand) d.onLand();
            this.drops.splice(i, 1);
            continue;
          }
          var st = 1 + Math.min(1.1, d.vy / 150);
          _m4.makeScale(0.13, 0.15 * st, 0.13);
          _m4.setPosition(d.x, d.yy, d.z);
        }
        this.dropMesh.setMatrixAt(i, _m4);
      }
      for (var j = this.drops.length; j < 8; j++) {
        this.dropMesh.setMatrixAt(j, _m4.makeScale(0, 0, 0));
      }
      this.dropMesh.instanceMatrix.needsUpdate = true;
    },

    /* ---------------------------------------------------------- 丁达尔光路 */
    updateBeam: function (sim) {
      var lab = this.lab, H = AF.H, C = this.C;
      var laser = lab.laser;
      var on = !!sim.laserOn;
      var col = C.laser[sim.P.laserColor] || C.laser.red;

      var ROW = [["prep", "colloid"], ["nacl", "nacl"], ["cuso4", "cuso4"], ["water", "water"]];
      var trans = {
        colloid: 1 - 0.50 * sim.scatter.colloid,
        nacl: 1,
        water: 1,
        cuso4: sim.P.laserColor === "red" ? 0.22 : (sim.P.laserColor === "green" ? 0.80 : 0.55)
      };

      var x0 = 0, by = 0, bz = 0, ok = false;
      if (on) {
        laser.updateWorldMatrix(true, false);
        var ap = _v1.copy(laser.userData.aperture);
        laser.localToWorld(ap);
        var dir = _v2.set(0, -1, 0).transformDirection(laser.matrixWorld);
        x0 = ap.x; by = ap.y; bz = ap.z;
        ok = dir.x > 0.98;
      }
      this.apGlow.visible = on;
      if (on) {
        this.apGlow.material.uniforms.uCol.value.copy(col);
        this.apGlow.material.uniforms.uInt.value = 1;
      }
      if (!ok) {
        this.airBeam.visible = false;
        this.beamLight.intensity = 0;
        for (var z = 0; z < ROW.length; z++) {
          var tr0 = this.tracks[ROW[z][0]];
          tr0.core.visible = tr0.halo.visible = tr0.dot.visible = false;
        }
        return;
      }

      // 光束从出光口出发，沿 +x 穿过它右边台面上的每一只烧杯
      var hits = [], p = 1;
      for (var i = 0; i < ROW.length; i++) {
        var b = lab[ROW[i][0]], key = ROW[i][1];
        b.getWorldPosition(_v3);
        if (_v3.y > 0.5) continue;                 // 还在铁架台上，不在光路上
        if (_v3.x - 3.0 < x0) continue;            // 光束还没到这只烧杯
        var T = this.tracks[ROW[i][0]];
        hits.push({ tr: T, x: _v3.x, p: p, sc: p * sim.scatter[key], tk: trans[key] });
        p *= trans[key];
      }

      // 空气里的光束：只有灰尘散射，极淡；进了液体就交给液体自己的散射光路
      var X_END = 84, len = Math.max(0.1, X_END - x0);
      this.airBeam.visible = true;
      this.airBeam.position.set(x0, by, bz);
      this.airBeam.scale.set(len, 1, 1);
      this.airMat.uniforms.uCol.value.copy(col);
      var pos = this.airGeo.attributes.position, arr = this.airInt.array;
      for (var v = 0; v < pos.count; v++) {
        var wx = x0 + pos.getX(v) * len;
        var a = 0.11;
        for (var h = 0; h < hits.length; h++) {
          var hh = hits[h];
          if (wx > hh.x - hh.tr.Ri && wx < hh.x + hh.tr.Ri) { a = 0; break; }
          if (wx >= hh.x + hh.tr.Ri) a = 0.11 * hh.p * hh.tk;
        }
        arr[v] = a * (1 - AF.smooth(58, 84, wx));
      }
      this.airInt.needsUpdate = true;

      // 液体里的散射光路 + 杯壁上的光点
      var best = null;
      for (var u2 = 0; u2 < ROW.length; u2++) {
        var tr0 = this.tracks[ROW[u2][0]];
        tr0.core.visible = tr0.halo.visible = tr0.dot.visible = false;
      }
      for (var q = 0; q < hits.length; q++) {
        var e = hits[q];
        var show = e.sc > 0.012;
        e.tr.core.visible = e.tr.halo.visible = show;
        e.tr.dot.visible = e.p * e.tk > 0.02;
        if (show) {
          e.tr.core.material.uniforms.uCol.value.copy(col);
          e.tr.core.material.uniforms.uInt.value = e.sc;
          e.tr.halo.material.uniforms.uCol.value.copy(col);
          e.tr.halo.material.uniforms.uInt.value = e.sc;
        }
        if (e.tr.dot.visible) {
          e.tr.dot.material.uniforms.uCol.value.copy(col);
          e.tr.dot.material.uniforms.uInt.value = e.p * e.tk;
        }
        if (!best || e.sc > best.sc) best = e;
      }

      if (best && best.sc > 0.05) {
        this.beamLight.color.copy(col);
        this.beamLight.position.set(best.x, by, bz);
        this.beamLight.intensity = 0.45 * best.sc;
      } else {
        this.beamLight.intensity = 0;
      }
    },

    /* -------------------------------------------------- 倒水液流 */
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
      this.bPrep.clear();
      this.drops.length = 0;
      this.stream.visible = false;
      this.flameK = 0;
      this.sedK = -1;
      this.sed.visible = false;
      this.steam.back.visible = this.steam.front.visible = false;
      this.airBeam.visible = false;
      this.beamLight.intensity = 0;
      this.apGlow.visible = false;
      for (var k in this.tracks) {
        this.tracks[k].core.visible = false;
        this.tracks[k].halo.visible = false;
        this.tracks[k].dot.visible = false;
      }
      for (var i = 0; i < this.wdSeed.length; i++) {
        this.wd.setMatrixAt(i, _m4.makeScale(0, 0, 0));
      }
      this.wd.instanceMatrix.needsUpdate = true;
    }
  };

})(window.AF);
