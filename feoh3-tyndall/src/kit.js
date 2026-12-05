/* kit.js — 基础工具、程序化贴图、材质、环境光照 */
window.AF = window.AF || {};
(function (AF) {
  "use strict";
  var V2 = THREE.Vector2;

  /* ---------------------------------------------------------------- math */
  AF.clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  AF.lerp = function (a, b, t) { return a + (b - a) * t; };
  AF.damp = function (a, b, l, dt) { return AF.lerp(a, b, 1 - Math.exp(-l * dt)); };
  AF.smooth = function (a, b, v) {
    var t = AF.clamp((v - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  AF.easeOut = function (t) { return 1 - Math.pow(1 - t, 3); };
  AF.rand = function (a, b) { return a + Math.random() * (b - a); };

  // sRGB 十六进制 → 线性工作色（配合 outputEncoding = sRGB 使用）
  AF.lin = function (hex) { return new THREE.Color(hex).convertSRGBToLinear(); };

  /* ------------------------------------------------------------- lathe */
  // profile: [[radius, y], ...] — closed loops make hollow shells
  AF.lathe = function (profile, seg) {
    var pts = [], i;
    for (i = 0; i < profile.length; i++) {
      pts.push(new V2(Math.max(profile[i][0], 0.0004), profile[i][1]));
    }
    var g = new THREE.LatheGeometry(pts, seg || 64);
    return g;
  };

  AF.circle = function (r, seg) { return new THREE.CircleGeometry(r, seg || 48); };

  /* ------------------------------------------------------------ canvas */
  AF.canvasTex = function (w, h, draw) {
    var c = document.createElement("canvas");
    c.width = w; c.height = h;
    var g = c.getContext("2d");
    draw(g, w, h);
    var t = new THREE.CanvasTexture(c);
    t.anisotropy = AF.aniso || 8;
    return t;
  };

  AF.noise = function (g, w, h, n, alpha, light) {
    for (var i = 0; i < n; i++) {
      var x = Math.random() * w, y = Math.random() * h;
      var s = Math.random() * 1.6 + 0.4;
      var v = light ? 255 : 0;
      g.fillStyle = "rgba(" + v + "," + v + "," + v + "," + (Math.random() * alpha) + ")";
      g.fillRect(x, y, s, s);
    }
  };

  /* ------------------------------------------------------------ textures */
  AF.tex = {};

  AF.makeBenchTexture = function () {
    // 深色环氧树脂台面：细微颗粒 + 大尺度斑驳
    var size = 1024;
    var color = AF.canvasTex(size, size, function (g, w, h) {
      g.fillStyle = "#25282B";
      g.fillRect(0, 0, w, h);
      // large mottling
      for (var i = 0; i < 90; i++) {
        var x = Math.random() * w, y = Math.random() * h;
        var r = 40 + Math.random() * 160;
        var grd = g.createRadialGradient(x, y, 0, x, y, r);
        var up = Math.random() > 0.5;
        grd.addColorStop(0, up ? "rgba(60,66,72,0.16)" : "rgba(8,10,12,0.16)");
        grd.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = grd;
        g.fillRect(x - r, y - r, r * 2, r * 2);
      }
      // speckles
      for (var k = 0; k < 26000; k++) {
        var sx = Math.random() * w, sy = Math.random() * h;
        var t = Math.random();
        if (t > 0.72) g.fillStyle = "rgba(150,158,166," + (0.05 + Math.random() * 0.22) + ")";
        else if (t > 0.4) g.fillStyle = "rgba(90,98,106," + (0.06 + Math.random() * 0.18) + ")";
        else g.fillStyle = "rgba(0,0,0," + (0.05 + Math.random() * 0.2) + ")";
        var s = Math.random() * 1.5 + 0.4;
        g.fillRect(sx, sy, s, s);
      }
    });
    color.wrapS = color.wrapT = THREE.RepeatWrapping;
    color.encoding = THREE.sRGBEncoding;
    color.anisotropy = AF.aniso || 8;

    var rough = AF.canvasTex(512, 512, function (g, w, h) {
      g.fillStyle = "#8a8a8a";
      g.fillRect(0, 0, w, h);
      for (var i = 0; i < 5000; i++) {
        var v = 110 + Math.random() * 90;
        g.fillStyle = "rgba(" + v + "," + v + "," + v + "," + (0.05 + Math.random() * 0.2) + ")";
        g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 3, 2 + Math.random() * 3);
      }
    });
    rough.wrapS = rough.wrapT = THREE.RepeatWrapping;
    return { color: color, rough: rough };
  };

  AF.makeRubberTexture = function () {
    var t = AF.canvasTex(512, 512, function (g, w, h) {
      g.fillStyle = "#22201E";
      g.fillRect(0, 0, w, h);
      for (var i = 0; i < 14000; i++) {
        var v = Math.random() > 0.6 ? 255 : 0;
        g.fillStyle = "rgba(" + v + "," + v + "," + v + "," + (Math.random() * 0.07) + ")";
        g.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5);
      }
      // faint mould parting line
      g.strokeStyle = "rgba(120,112,104,0.13)";
      g.lineWidth = 2;
      g.beginPath(); g.moveTo(0, h * 0.5); g.lineTo(w, h * 0.5); g.stroke();
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.encoding = THREE.sRGBEncoding;
    return t;
  };

  // 有色布条：平纹棉布，近看有经纬线
  AF.makeClothTexture = function () {
    var t = AF.canvasTex(256, 256, function (g, w, h) {
      g.fillStyle = "#d8d8d8";
      g.fillRect(0, 0, w, h);
      for (var y = 0; y < h; y += 4) {
        g.fillStyle = (y / 4) % 2 ? "rgba(255,255,255,0.20)" : "rgba(0,0,0,0.16)";
        g.fillRect(0, y, w, 2);
      }
      for (var x = 0; x < w; x += 4) {
        g.fillStyle = (x / 4) % 2 ? "rgba(255,255,255,0.16)" : "rgba(0,0,0,0.14)";
        g.fillRect(x, 0, 2, h);
      }
      for (var i = 0; i < 2600; i++) {
        var v = Math.random() > 0.5 ? 255 : 0;
        g.fillStyle = "rgba(" + v + "," + v + "," + v + "," + (Math.random() * 0.10) + ")";
        g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
      }
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(3, 12);
    t.encoding = THREE.sRGBEncoding;
    return t;
  };

  // 烧杯印字：白釉刻度线（大、粗、亮，保证一米外可读）
  // span：这张刻度贴图覆盖的器皿高度（场景单位）。刻度线的高度从器皿底算起。
  AF.makeBeakerMarks = function (heights, texts, label, span) {
    var W = 1024, H = 1024;
    var SPAN = span || 14.5;
    var t = AF.canvasTex(W, H, function (g, w, h) {
      g.clearRect(0, 0, w, h);
      g.strokeStyle = "rgba(255,255,255,0.97)";
      g.fillStyle = "rgba(255,255,255,0.97)";
      g.lineCap = "round";
      g.shadowColor = "rgba(0,0,0,0.55)";
      g.shadowBlur = 6;

      for (var i = 0; i < heights.length; i++) {
        var y = h - (heights[i] / SPAN) * h;
        var major = texts[i] !== "";
        g.lineWidth = major ? 8 : 5;
        g.beginPath();
        g.moveTo(w * 0.28, y);
        g.lineTo(w * (major ? 0.47 : 0.40), y);
        g.stroke();
        if (major) {
          g.font = "700 58px ui-sans-serif, system-ui, sans-serif";
          g.textAlign = "left";
          g.textBaseline = "middle";
          g.fillText(texts[i], w * 0.505, y);
        }
      }
      g.font = "700 46px ui-sans-serif, system-ui, sans-serif";
      g.textAlign = "left";
      g.fillText(label, w * 0.28, h * 0.155);
      g.font = "600 30px ui-sans-serif, system-ui, sans-serif";
      g.fillText("BOROSILICATE 3.3", w * 0.28, h * 0.105);
    });
    t.encoding = THREE.sRGBEncoding;
    return t;
  };

  // 圆底烧瓶上的印字（容量、厂标）
  AF.makeFlaskMark = function (a, b) {
    var t = AF.canvasTex(512, 256, function (g, w, h) {
      g.clearRect(0, 0, w, h);
      g.fillStyle = "rgba(255,255,255,0.9)";
      g.textAlign = "center";
      g.font = "600 54px ui-sans-serif, system-ui, sans-serif";
      g.fillText(a || "500 mL", w / 2, h * 0.52);
      g.font = "500 30px ui-sans-serif, system-ui, sans-serif";
      g.fillText(b || "GG-17", w / 2, h * 0.76);
    });
    t.encoding = THREE.sRGBEncoding;
    return t;
  };

  // 通用标签贴图：标题 / 化学式 / 说明 / 色带
  AF.makeLabelTex = function (o) {
    var t = AF.canvasTex(512, 384, function (g, w, h) {
      g.fillStyle = o.paper || "#f3efe3";
      g.fillRect(0, 0, w, h);
      g.strokeStyle = o.ink || "#1d2b36";
      g.lineWidth = 9;
      g.strokeRect(12, 12, w - 24, h - 24);
      g.fillStyle = o.ink || "#1d2b36";
      g.textAlign = "center";
      g.font = "700 " + (o.size || 88) + "px 'Songti SC','SimSun','Times New Roman',serif";
      g.fillText(o.title, w / 2, h * 0.40);
      if (o.formula) {
        g.font = "600 " + (o.fsize || 42) + "px ui-sans-serif, system-ui, sans-serif";
        g.fillText(o.formula, w / 2, h * 0.60);
      }
      if (o.sub) {
        g.font = "500 " + (o.ssize || 30) + "px ui-sans-serif, system-ui, sans-serif";
        g.fillText(o.sub, w / 2, h * 0.78);
      }
      if (o.band) {
        g.fillStyle = o.band;
        g.fillRect(56, h * 0.86, w - 112, 7);
      }
    });
    t.encoding = THREE.sRGBEncoding;
    return t;
  };

  // 试剂瓶标签
  AF.makeBottleLabel = function () {
    var t = AF.canvasTex(512, 640, function (g, w, h) {
      g.fillStyle = "#f3efe3";
      g.fillRect(0, 0, w, h);
      g.strokeStyle = "#1d2b36";
      g.lineWidth = 10;
      g.strokeRect(14, 14, w - 28, h - 28);
      g.fillStyle = "#1d2b36";
      g.textAlign = "center";
      g.font = "700 96px 'Times New Roman', serif";
      g.fillText("酚酞", w / 2, 190);
      g.font = "500 40px ui-sans-serif, system-ui, sans-serif";
      g.fillText("PHENOLPHTHALEIN", w / 2, 250);
      g.strokeStyle = "#1d2b36";
      g.lineWidth = 4;
      g.beginPath(); g.moveTo(60, 285); g.lineTo(w - 60, 285); g.stroke();
      g.font = "500 38px ui-sans-serif, system-ui, sans-serif";
      g.fillText("指示剂  C₂₀H₁₄O₄", w / 2, 350);
      g.font = "500 34px ui-sans-serif, system-ui, sans-serif";
      g.fillText("0.1% 乙醇溶液", w / 2, 410);
      g.fillStyle = "#b3124e";
      g.fillRect(60, 470, w - 120, 6);
      g.fillStyle = "#1d2b36";
      g.font = "500 30px ui-sans-serif, system-ui, sans-serif";
      g.fillText("变色范围 pH 8.2 – 10.0", w / 2, 540);
      g.font = "500 26px ui-sans-serif, system-ui, sans-serif";
      g.fillText("无色 → 粉红", w / 2, 585);
    });
    t.encoding = THREE.sRGBEncoding;
    return t;
  };

  // 玻璃表面的极淡擦拭痕迹 / 水渍（粗糙度扰动，破坏"完美 CG 球"感）
  AF.makeGlassSmudge = function () {
    var t = AF.canvasTex(512, 512, function (g, w, h) {
      g.fillStyle = "#ffffff";
      g.fillRect(0, 0, w, h);
      // 竖向擦拭条
      for (var i = 0; i < 110; i++) {
        var x = Math.random() * w;
        var ww = 0.8 + Math.random() * 5.5;
        g.fillStyle = "rgba(118,118,118," + (0.03 + Math.random() * 0.08) + ")";
        g.fillRect(x, 0, ww, h);
      }
      // 淡淡的水渍 / 指印
      for (var k = 0; k < 30; k++) {
        var cx = Math.random() * w, cy = Math.random() * h;
        var r = 10 + Math.random() * 48;
        var grd = g.createRadialGradient(cx, cy, 0, cx, cy, r);
        grd.addColorStop(0, "rgba(146,146,146," + (0.05 + Math.random() * 0.09) + ")");
        grd.addColorStop(1, "rgba(146,146,146,0)");
        g.fillStyle = grd;
        g.fillRect(cx - r, cy - r, r * 2, r * 2);
      }
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  };

  // 台面水渍 / 旧痕：alphaMap 用（白=不透明）
  AF.makeBenchStains = function () {
    var t = AF.canvasTex(1024, 1024, function (g, w, h) {
      g.fillStyle = "#000000";
      g.fillRect(0, 0, w, h);

      // 大块极淡的旧水痕
      for (var i = 0; i < 6; i++) {
        var cx = 90 + Math.random() * (w - 180);
        var cy = 90 + Math.random() * (h - 180);
        var r = 60 + Math.random() * 150;
        var grd = g.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
        grd.addColorStop(0.0, "rgba(255,255,255,0.07)");
        grd.addColorStop(0.80, "rgba(255,255,255,0.10)");
        grd.addColorStop(0.95, "rgba(255,255,255,0.30)");   // 边缘的深色水线
        grd.addColorStop(1.0, "rgba(255,255,255,0)");
        g.fillStyle = grd;
        g.fillRect(cx - r, cy - r, r * 2, r * 2);
      }

      // 干涸的液滴斑点
      for (var k = 0; k < 70; k++) {
        var x = Math.random() * w, y = Math.random() * h;
        var rr = 2 + Math.random() * 9;
        var a = 0.08 + Math.random() * 0.16;
        g.beginPath();
        g.arc(x, y, rr, 0, Math.PI * 2);
        g.strokeStyle = "rgba(255,255,255," + a + ")";
        g.lineWidth = 1 + Math.random() * 1.6;
        g.stroke();
      }

      // 几道极淡的划痕
      for (var s = 0; s < 14; s++) {
        var x0 = Math.random() * w, y0 = Math.random() * h;
        var len = 20 + Math.random() * 90;
        var ang = Math.random() * Math.PI;
        g.beginPath();
        g.moveTo(x0, y0);
        g.lineTo(x0 + Math.cos(ang) * len, y0 + Math.sin(ang) * len);
        g.strokeStyle = "rgba(255,255,255," + (0.05 + Math.random() * 0.08) + ")";
        g.lineWidth = 0.8 + Math.random() * 0.8;
        g.stroke();
      }
    });
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    return t;
  };

  /* ----------------------------------------------------------- materials */
  // 共享折射 uniform（预留，当前默认关闭）
  AF.refr = {
    tex: { value: null },
    res: { value: new THREE.Vector2(1, 1) },
    amount: { value: 0 },
    // 所有声明了 uRefr 的材质。渲背景/折射通道时必须全部隐藏，
    // 否则会形成"一边写这张 RT、一边采样它"的反馈环（WebGL 未定义行为）。
    users: []
  };

  // 玻璃：漫反射必须接近黑（真实玻璃没有漫散射），形体只由镜面高光 + 菲涅尔边缘定义。
  // 输出用"加法 + 遮挡"的混合：rgb 是要加到画面上的光，a 是要挡住多少背景。
  // 高光因此不会被不透明度衰减，瓶身也不会被主光照成一层灰膜。
  function premultBlend(mat) {
    mat.blending = THREE.CustomBlending;
    mat.blendEquation = THREE.AddEquation;
    mat.blendSrc = THREE.OneFactor;
    mat.blendDst = THREE.OneMinusSrcAlphaFactor;
    mat.blendSrcAlpha = THREE.OneFactor;
    mat.blendDstAlpha = THREE.OneMinusSrcAlphaFactor;
    mat.premultipliedAlpha = false;
    return mat;
  }
  AF.premultBlend = premultBlend;

  function fresnelGlass(mat, strength, tint, edge, refract) {
    var edgeK = (edge === undefined ? 0.62 : edge).toFixed(3);
    var refrK = (refract === undefined ? 0 : refract).toFixed(3);
    var strK = strength.toFixed(3);
    AF.refr.users.push(mat);
    premultBlend(mat);
    mat.onBeforeCompile = function (shader) {
      shader.uniforms.uRefr = AF.refr.tex;
      shader.uniforms.uRes = AF.refr.res;
      shader.uniforms.uRefrAmt = AF.refr.amount;

      shader.fragmentShader =
        "uniform sampler2D uRefr;\nuniform vec2 uRes;\nuniform float uRefrAmt;\n" +
        shader.fragmentShader;

      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <dithering_fragment>",
        [
          "#include <dithering_fragment>",
          "vec3 _c = gl_FragColor.rgb;",
          "float _a0 = gl_FragColor.a;",
          "float _ndv = abs(dot(normalize(normal), normalize(vViewPosition)));",
          "float _edge = 1.0 - clamp(_ndv, 0.0, 1.0);",
          "float _f1 = pow(_edge, 4.6);",
          "float _f2 = pow(_edge, 26.0);",
          "float _sp = max(_c.r, max(_c.g, _c.b));",

          "float _rk = " + refrK + " * uRefrAmt;",
          "if (_rk > 0.001) {",
          "  vec2 _uv = gl_FragCoord.xy / uRes;",
          // 视空间法线 → 屏幕偏移。0.016 是 UV 单位的位移尺度（约 2–4 px/1cm 壁厚）
          "  vec2 _n = normalize(vec3(normal.xy, 0.45)).xy;",
          "  vec2 _off = _n * 0.016 * (0.32 + _edge * 1.5) * _rk;",
          "  vec2 _suv = clamp(_uv + _off, vec2(0.004), vec2(0.996));",
          "  vec3 _refr = texture2D(uRefr, _suv).rgb;",
          // 硼硅玻璃的极淡青绿，厚度方向更明显
          "  _refr *= mix(vec3(0.962, 0.996, 0.992), vec3(0.84, 0.955, 0.925), _f1);",
          "  float _mixK = clamp(0.68 + _f1 * 0.26, 0.0, 0.93) * _rk;",
          "  _c = mix(_c, _refr * _a0, _mixK);",
          "}",

          // 轮廓内侧压一条暗边：真实玻璃在剪影内缘有一段全反射的暗带。
          // 预乘混合下"变暗"要靠提高遮挡量，而不是压低出射光。
          "float _band = smoothstep(0.50, 0.84, _edge) * (1.0 - smoothstep(0.88, 1.0, _edge));",
          "float _a = _a0 + _f1 * " + strK + " + _f2 * " + edgeK + " + _sp * 0.90 + _band * " + edgeK + " * 0.42;",
          "if (_rk > 0.001) { _a += 0.20 * _rk * _f1; }",
          "_a = clamp(_a, 0.0, 0.97);",

          "_c = mix(_c, vec3(" + tint + "), _f1 * 0.45);",
          "_c *= 1.0 - _band * " + (edgeK * 0.70).toFixed(3) + ";",
          // 最外缘一条硬高光线，把剪影"咬"出来
          "_c += _f2 * 0.30 * " + edgeK + ";",
          "gl_FragColor = vec4(_c, _a);"
        ].join("\n")
      );
    };
    mat.customProgramCacheKey = function () { return "pglass" + strK + "_" + edgeK + "_" + refrK; };
    return mat;
  }
  AF.fresnelGlass = fresnelGlass;


  /* --------------------------------------------------------- 气体体积 */
  // 气体是"有厚度的介质"，不是色块。三件事决定它像不像真的：
  //  1) 光程 = 2·R·|n·v|：正对时最厚、掠射时趋近于 0。所以剪影边缘必须变淡 ——
  //     早先用 1-|n·v| 把边缘画浓了，结果是一块绿漆。
  //  2) 透过率走 Beer–Lambert：a = 1 - exp(-σ·L·ρ)。薄处几乎透明，厚处才显色。
  //  3) 前沿（气体与空气的界面）是被噪声搅动的扩散带，不是一条水平线。
  // 正/背面各画一遍、每遍只算一半光程：背面在内容物之后，正面在内容物之前，
  // 布条和液面才会被"包"在气体里。
  AF.makeGasMaterial = function (hexPale, hexDeep, sigma, scale, side) {
    var mat = new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 1,
      depthWrite: false, side: side === undefined ? THREE.FrontSide : side,
      toneMapped: false
    });
    var u = {
      uBase: { value: 0 },
      uTop: { value: 10 },
      uTime: { value: 0 },
      uAmt: { value: 0 },
      uSigma: { value: sigma === undefined ? 0.11 : sigma },
      uScale: { value: scale === undefined ? 1 : scale },
      uPale: { value: AF.lin(hexPale) },
      uDeep: { value: AF.lin(hexDeep) },
      uRFix: { value: 0 },
      uWisp: { value: 0 },
      uRadial: { value: 0 },
      uAxis: { value: new THREE.Vector2() }
    };
    mat.userData.gasU = u;
    mat.onBeforeCompile = function (shader) {
      Object.keys(u).forEach(function (k) { shader.uniforms[k] = u[k]; });

      shader.vertexShader = "varying vec3 vGW;\nvarying vec3 vGN;\nvarying float vGR;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\n" +
          "  vGW = (modelMatrix * vec4(transformed, 1.0)).xyz;\n" +
          "  vGN = normalize(mat3(modelMatrix) * normal);\n" +
          "  vGR = length(transformed.xz);"
        );

      shader.fragmentShader = [
        "uniform float uBase; uniform float uTop; uniform float uTime; uniform float uAmt;",
        "uniform float uSigma; uniform float uScale; uniform float uRFix; uniform float uWisp; uniform float uRadial;",
        "uniform vec2 uAxis;",
        "uniform vec3 uPale; uniform vec3 uDeep;",
        "varying vec3 vGW; varying vec3 vGN; varying float vGR;",
        "float hash31(vec3 p){ p = fract(p * 0.3183099 + vec3(0.11,0.17,0.13)); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }",
        "float vnoise(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f);",
        "  float n000=hash31(i), n100=hash31(i+vec3(1,0,0)), n010=hash31(i+vec3(0,1,0)), n110=hash31(i+vec3(1,1,0));",
        "  float n001=hash31(i+vec3(0,0,1)), n101=hash31(i+vec3(1,0,1)), n011=hash31(i+vec3(0,1,1)), n111=hash31(i+vec3(1,1,1));",
        "  return mix(mix(mix(n000,n100,f.x), mix(n010,n110,f.x), f.y), mix(mix(n001,n101,f.x), mix(n011,n111,f.x), f.y), f.z); }",
        "float fbm(vec3 p){ float a=0.5, r=0.0; for(int i=0;i<4;i++){ r+=a*vnoise(p); p*=2.02; a*=0.5; } return r; }",
        shader.fragmentShader
      ].join("\n");

      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <dithering_fragment>",
        [
          "#include <dithering_fragment>",
          "  float _h = clamp((vGW.y - uBase) / max(0.05, uTop - uBase), 0.0, 1.0);",
          // 三层不同频率的噪声：大尺度是团块，中尺度是丝缕，小尺度是细密起伏
          "  vec3 _q = vec3(vGW.x * 1.30 * uScale, vGW.y * 1.00 * uScale - uTime * 0.30, vGW.z * 1.30 * uScale);",
          "  float _n = fbm(_q) * 0.55 + fbm(_q * 2.3 + 7.0) * 0.30 + fbm(_q * 5.1 + 19.0) * 0.15;",
          // 前沿：气体与空气的界面被噪声搅开，是一层扩散带
          "  float _front = 1.0 - smoothstep(0.74, 0.99, _h + (_n - 0.5) * 0.34);",
          "  _front *= 1.0 - smoothstep(0.94, 1.0, _h);",
          "  float _bot = smoothstep(0.0, 0.03, _h);",
          // 氯气密度是空气的 2.4 倍，底部天然更浓
          "  float _grav = mix(1.28, 0.78, _h);",
          "  float _rho = uAmt * _front * _bot * _grav * (0.60 + 0.80 * _n);",
          // 白雾是絮状的：噪声只调制"有没有"，不调制"有多浓"，否则会糊成一个球
          "  _rho *= mix(1.0, smoothstep(0.34, 0.78, _n) * 1.55, uWisp);",
          // 相机位置要从 viewMatrix 反推：three 只给 Shader/Phong/Toon/Standard 材质上传 cameraPosition，
          // MeshBasicMaterial 里它恒为 0
          "  vec3 _vt = viewMatrix[3].xyz;",
          "  vec3 _cam = -vec3(dot(viewMatrix[0].xyz, _vt), dot(viewMatrix[1].xyz, _vt), dot(viewMatrix[2].xyz, _vt));",
          "  vec3 _rd = normalize(vGW - _cam);",
          // 瓶口的白雾没有容器约束：按视线到羽流轴线的最近距离衰减，形体由密度决定而不是由网格决定
          "  vec2 _ro2 = _cam.xz - uAxis;",
          "  float _tt = -dot(_ro2, _rd.xz) / max(1e-4, dot(_rd.xz, _rd.xz));",
          "  float _pr = uRFix * mix(1.0, 0.30, _h);",
          "  float _qr = length(_ro2 + _rd.xz * _tt) / max(0.01, _pr);",
          "  float _pl = exp(-2.6 * _qr * _qr) * smoothstep(0.0, 0.20, _h);",
          "  _rho *= mix(1.0, _pl, uRadial);",
          // 视线穿过回转体的光程（每遍只算一半，正背面合起来才是全光程）
          "  float _ndv = abs(dot(normalize(vGN), -_rd));",
          "  float _R = uRadial > 0.5 ? _pr : (uRFix > 0.0 ? uRFix : vGR);",
          "  float _L = _R * _ndv;",
          "  float _tau = uSigma * _L * _rho;",
          "  float _a = 1.0 - exp(-_tau);",
          "  gl_FragColor.rgb = mix(uPale, uDeep, clamp(_tau * 1.15, 0.0, 1.0));",
          "  gl_FragColor.a = clamp(_a, 0.0, 0.86);"
        ].join("\n")
      );
    };
    mat.customProgramCacheKey = function () { return "cl2gas2" + (side === THREE.BackSide ? "b" : "f"); };
    return mat;
  };

  // 一份气体 = 背面（画在内容物之后）+ 正面（画在内容物之前）
  AF.makeGasPair = function (parent, opt) {
    opt = opt || {};
    var back = new THREE.Mesh(new THREE.BufferGeometry(),
      AF.makeGasMaterial(opt.pale, opt.deep, opt.sigma, opt.scale, THREE.BackSide));
    var front = new THREE.Mesh(new THREE.BufferGeometry(),
      AF.makeGasMaterial(opt.pale, opt.deep, opt.sigma, opt.scale, THREE.FrontSide));
    back.renderOrder = 20; front.renderOrder = 25;
    back.visible = false; front.visible = false;
    back.frustumCulled = false; front.frustumCulled = false;
    parent.add(back); parent.add(front);
    return { back: back, front: front, u: back.material.userData.gasU, uf: front.material.userData.gasU };
  };

  /* --------------------------------------------------------- 液体折射 */
  // 水/溶液是"会弯折背景的有色介质"：屏幕空间采样 + 液体染色 + 边缘薄雾。
  // 比玻璃更强的一次折射（0.030 vs 0.016），因为没有两层壳互相抵消。
  // 同样是预乘混合：折射来的背景按权重加进来，镜面高光保持加法。
  function liquidGlass(mat, refrK, tintK, tintRGB, bodyK) {
    AF.refr.users.push(mat);
    var rk = (refrK === undefined ? 1.0 : refrK).toFixed(2);
    var tk = (tintK === undefined ? 1.0 : tintK).toFixed(2);
    var tc = tintRGB || "1.0,1.0,1.0";
    var bk = (bodyK === undefined ? 0.0 : bodyK).toFixed(3);
    // 只画朝向相机的半个壳：整个液柱的"体积感"在片元里一次算完。
    // 双面各画一遍会让遮挡量翻倍、把液体压成一块黑。
    mat.side = THREE.FrontSide;
    premultBlend(mat);
    mat.onBeforeCompile = function (shader) {
      shader.uniforms.uRefr = AF.refr.tex;
      shader.uniforms.uRes = AF.refr.res;
      shader.uniforms.uRefrAmt = AF.refr.amount;

      shader.fragmentShader =
        "uniform sampler2D uRefr;\nuniform vec2 uRes;\nuniform float uRefrAmt;\n" +
        shader.fragmentShader;

      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <dithering_fragment>",
        [
          "#include <dithering_fragment>",
          "vec3 _c = gl_FragColor.rgb;",
          "float _a0 = gl_FragColor.a;",
          "float _ndv = abs(dot(normalize(normal), normalize(vViewPosition)));",
          "float _edge = 1.0 - clamp(_ndv, 0.0, 1.0);",
          "float _sp = max(_c.r, max(_c.g, _c.b));",
          "float _rk = " + rk + " * uRefrAmt;",
          "float _a = _a0 + _sp * 0.90 + pow(_edge, 6.0) * 0.10;",
          // 液体是柱面透镜，不是叠在背景上的一层雾：它把背后的景物整体换掉（倒像 + 压缩），
          // 所以替换权重接近 1，而且要按同样比例遮挡背景 —— 少了这一步，
          // 液体看起来就跟空瓶一样通透，等于没画。
          "float _body = uRefrAmt > 0.001 ? clamp(0.74 + _edge * 0.18, 0.0, 0.92) : 0.0;",
          "float _on = uRefrAmt > 0.001 ? " + rk + " : 0.0;",
          "if (_rk > 0.001) {",
          "  vec2 _uv = gl_FragCoord.xy / uRes;",
          // 装满液体的圆柱/球是一块厚透镜：正对处不偏折，越靠边缘偏折越大，而且
          // 是"倒像"——左缘看到的是背景的右半边。方向搞反的话，瓶底会映出
          // 下面的石棉网而不是瓶里的药品。
          "  vec2 _off = -normal.xy * 0.030 * pow(_edge, 0.75) * _on;",
          "  vec2 _suv = clamp(_uv + _off, vec2(0.004), vec2(0.996));",
          "  vec3 _refr = texture2D(uRefr, _suv).rgb;",
          // 液体自身的线性色给背景"染色"（不是相乘，否则深色液体会把背景压黑）
          "  vec3 _tint = mix(vec3(1.0), vec3(" + tc + "), " + tk + ");",
          "  _c = _c * (1.0 - _body) + _refr * _tint * _body * 0.88;",
          "  _a += _body * 0.84;",
          "}",
          // 液体有体积：贴着器壁处是全反射的亮边，正对处通透
          "float _rim = pow(_edge, 3.0);",
          // 有色溶液自己散射出来的光：只靠染色的话，背景一暗整杯就成了一块黑，
          // 硫酸铜就看不出蓝了。
          "_c += vec3(" + tc + ") * " + bk + " * (0.30 + 0.34 * _rim);",
          "_c += vec3(0.60, 0.72, 0.80) * (0.006 + 0.10 * _rim);",
          "_a += 0.02 + 0.12 * _rim;",
          "_a = clamp(_a, 0.0, 0.94);",
          "gl_FragColor = vec4(_c, _a);"
        ].join("\n")
      );
    };
    mat.customProgramCacheKey = function () { return "pliquid" + rk + "_" + tk + "_" + tc + "_" + bk; };
    return mat;
  }
  AF.liquidGlass = liquidGlass;

  // 颜色会变的液体（Fe(OH)₃ 胶体：无色 → 浅黄 → 红褐色 → 聚沉变浑）。
  // 透过率颜色 uTint 按 Beer–Lambert 乘到折射来的背景上；uBody 是液体自己散射出来的光
  // （清亮的水几乎没有，胶体有一点，悬浊液很多）；uTurb 是浑浊度带来的额外遮挡。
  function liquidDyn(mat, refrK) {
    AF.refr.users.push(mat);
    var rk = (refrK === undefined ? 1.0 : refrK).toFixed(2);
    mat.side = THREE.FrontSide;
    mat.userData.uTint = { value: new THREE.Vector3(1, 1, 1) };
    mat.userData.uBody = { value: new THREE.Vector3(0, 0, 0) };
    mat.userData.uTurb = { value: 0 };
    premultBlend(mat);
    mat.onBeforeCompile = function (shader) {
      shader.uniforms.uRefr = AF.refr.tex;
      shader.uniforms.uRes = AF.refr.res;
      shader.uniforms.uRefrAmt = AF.refr.amount;
      shader.uniforms.uTint = mat.userData.uTint;
      shader.uniforms.uBody = mat.userData.uBody;
      shader.uniforms.uTurb = mat.userData.uTurb;

      shader.fragmentShader =
        "uniform sampler2D uRefr;\nuniform vec2 uRes;\nuniform float uRefrAmt;\n" +
        "uniform vec3 uTint;\nuniform vec3 uBody;\nuniform float uTurb;\n" +
        shader.fragmentShader;

      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <dithering_fragment>",
        [
          "#include <dithering_fragment>",
          "vec3 _c = gl_FragColor.rgb;",
          "float _a0 = gl_FragColor.a;",
          "float _ndv = abs(dot(normalize(normal), normalize(vViewPosition)));",
          "float _edge = 1.0 - clamp(_ndv, 0.0, 1.0);",
          "float _sp = max(_c.r, max(_c.g, _c.b));",
          "float _rk = " + rk + " * uRefrAmt;",
          "float _a = _a0 + _sp * 0.90 + pow(_edge, 6.0) * 0.10;",
          "float _body = uRefrAmt > 0.001 ? clamp(0.74 + _edge * 0.18, 0.0, 0.92) : 0.0;",
          "float _on = uRefrAmt > 0.001 ? " + rk + " : 0.0;",
          "if (_rk > 0.001) {",
          "  vec2 _uv = gl_FragCoord.xy / uRes;",
          "  vec2 _off = -normal.xy * 0.030 * pow(_edge, 0.75) * _on;",
          "  vec2 _suv = clamp(_uv + _off, vec2(0.004), vec2(0.996));",
          "  vec3 _refr = texture2D(uRefr, _suv).rgb;",
          // 视线穿过液柱的光程：正对处最厚，贴着器壁处薄
          "  float _th = mix(1.0, 0.45, _edge);",
          "  vec3 _tr = pow(clamp(uTint, 0.0, 1.0), vec3(_th * 1.6));",
          "  _c = _c * (1.0 - _body) + _refr * _tr * _body * 0.88;",
          "  _a += _body * 0.84;",
          "}",
          // 液体自身散射出来的光：胶体粒子 / 悬浊液颗粒把环境光散射进眼睛
          "float _rim = pow(_edge, 3.0);",
          "_c += uBody * (0.30 + 0.34 * _rim);",
          "_a += uTurb * 0.62;",
          "_c += vec3(0.60, 0.72, 0.80) * (0.006 + 0.10 * _rim);",
          "_a += 0.02 + 0.12 * _rim;",
          "_a = clamp(_a, 0.0, 0.96);",
          "gl_FragColor = vec4(_c, _a);"
        ].join("\n")
      );
    };
    mat.customProgramCacheKey = function () { return "pliqdyn" + rk; };
    return mat;
  }
  AF.liquidDyn = liquidDyn;

  AF.buildMaterials = function () {
    var M = {};
    var smudge = AF.makeGlassSmudge();

    // 玻璃的漫反射色必须接近黑：真实玻璃没有漫散射，任何可见的填充色都是被主光照出来的灰膜。
    // 形体只来自 ① 环境条灯的镜面反射 ② 菲涅尔边缘 ③ 屏幕空间折射。
    M.glassFront = fresnelGlass(new THREE.MeshPhysicalMaterial({
      color: AF.lin(0x05080a),
      metalness: 0,
      roughness: 0.05,
      roughnessMap: smudge,
      transparent: true,
      opacity: 0.055,
      envMapIntensity: 1.55,
      clearcoat: 0.32,
      clearcoatRoughness: 0.05,
      ior: 1.52,
      specularIntensity: 1,
      reflectivity: 0.5,
      side: THREE.FrontSide,
      depthWrite: false
    }), 1.08, "0.58,0.84,0.88", 0.62, 1.0);

    M.glassBack = fresnelGlass(new THREE.MeshPhysicalMaterial({
      color: AF.lin(0x05080a),
      metalness: 0,
      roughness: 0.09,
      roughnessMap: smudge,
      transparent: true,
      opacity: 0.038,
      envMapIntensity: 1.20,
      clearcoat: 0.28,
      clearcoatRoughness: 0.07,
      ior: 1.52,
      side: THREE.BackSide,
      depthWrite: false
    }), 0.62, "0.55,0.80,0.85", 0.62, 0.55);

    M.tubeGlass = fresnelGlass(new THREE.MeshPhysicalMaterial({
      color: AF.lin(0x05080a),
      metalness: 0,
      roughness: 0.06,
      roughnessMap: smudge,
      transparent: true,
      opacity: 0.075,
      envMapIntensity: 1.65,
      clearcoat: 0.30,
      clearcoatRoughness: 0.04,
      ior: 1.52,
      side: THREE.FrontSide,
      depthWrite: false
    }), 0.42, "0.66,0.88,0.92", 0.20, 0.55);

    // 磨砂口 / 毛玻璃片：粗糙、几乎不折射，只留一层均匀的雾白
    M.frostGlass = new THREE.MeshPhysicalMaterial({
      color: AF.lin(0xe4ecef),
      metalness: 0,
      roughness: 0.58,
      transparent: true,
      opacity: 0.40,
      envMapIntensity: 0.9,
      clearcoat: 0,
      ior: 1.52,
      side: THREE.DoubleSide,
      depthWrite: false
    });

    // 厚壁玻璃件（漏斗颈部、玻璃塞、玻璃片）：填充稍高，但仍以边缘为主
    M.thickGlass = fresnelGlass(new THREE.MeshPhysicalMaterial({
      color: AF.lin(0x05080a),
      metalness: 0,
      roughness: 0.06,
      roughnessMap: smudge,
      transparent: true,
      opacity: 0.085,
      envMapIntensity: 1.6,
      clearcoat: 0.32,
      clearcoatRoughness: 0.05,
      ior: 1.52,
      side: THREE.DoubleSide,
      depthWrite: false
    }), 0.95, "0.60,0.85,0.89", 0.55, 0.85);

    M.chrome = new THREE.MeshStandardMaterial({
      color: AF.lin(0xc9ced3), metalness: 1, roughness: 0.19, envMapIntensity: 1.15
    });

    M.steel = new THREE.MeshStandardMaterial({
      color: AF.lin(0x8d9499), metalness: 0.9, roughness: 0.38, envMapIntensity: 0.95
    });

    M.iron = new THREE.MeshStandardMaterial({
      color: AF.lin(0x1a1c1e), metalness: 0.35, roughness: 0.70, envMapIntensity: 0.32
    });

    M.ironEdge = new THREE.MeshStandardMaterial({
      color: AF.lin(0x0f1113), metalness: 0.30, roughness: 0.58, envMapIntensity: 0.30
    });

    var rub = AF.makeRubberTexture();
    M.rubber = new THREE.MeshStandardMaterial({
      color: AF.lin(0xffffff), map: rub, roughness: 0.8, metalness: 0.04, envMapIntensity: 0.45
    });
    // 胶塞：实拍都是米白/米色（refs 01/02/15），不是深灰
    M.stopper = new THREE.MeshStandardMaterial({
      color: AF.lin(0xe6dac4), roughness: 0.74, metalness: 0.0, envMapIntensity: 0.30
    });
    // 分液漏斗活塞手柄：实拍为红色（ref 05）
    M.redPlastic = new THREE.MeshPhysicalMaterial({
      color: AF.lin(0xc22a22), metalness: 0, roughness: 0.36, envMapIntensity: 0.55,
      clearcoat: 0.25, clearcoatRoughness: 0.2
    });
    M.rubberBottle = new THREE.MeshStandardMaterial({
      color: AF.lin(0xd8b8ac), map: rub, roughness: 0.46, metalness: 0.05, envMapIntensity: 0.75
    });

    // 台面：黑色环氧树脂，哑光不反光（ref 21）
    M.benchTop = new THREE.MeshStandardMaterial({
      color: AF.lin(0x24272a), metalness: 0, roughness: 0.92, envMapIntensity: 0.08
    });

    // 柜体：深灰烤漆钢板（ref 21 的白色柜体在深色界面里会抢走全部注意力）
    M.cabinet = new THREE.MeshStandardMaterial({
      color: AF.lin(0x4b5259), metalness: 0.0, roughness: 0.66, envMapIntensity: 0.16
    });

    M.labelPaper = new THREE.MeshStandardMaterial({
      color: AF.lin(0xf7f3e6), roughness: 0.85, metalness: 0, envMapIntensity: 0.3
    });

    M.amberGlass = new THREE.MeshPhysicalMaterial({
      color: AF.lin(0x9a5316), metalness: 0, roughness: 0.07, transparent: true, opacity: 0.66,
      envMapIntensity: 1.35, clearcoat: 1, clearcoatRoughness: 0.03, ior: 1.5, side: THREE.DoubleSide
    });

    /* ---- 氯气实验新增 ---- */

    // 瓷（酒精灯芯管、表面皿白瓷边）
    M.porcelain = new THREE.MeshPhysicalMaterial({
      color: AF.lin(0xe9e7e1), metalness: 0, roughness: 0.34, envMapIntensity: 0.8,
      clearcoat: 0.55, clearcoatRoughness: 0.16
    });

    // 石棉网中心的石棉（灰白、粗糙）——实拍为白色陶土衬垫（ref 14）
    M.asbestos = new THREE.MeshStandardMaterial({
      color: AF.lin(0xcbc9c2), metalness: 0, roughness: 0.96, envMapIntensity: 0.10
    });

    // 细铁丝网（石棉网外圈）
    M.wireMesh = new THREE.MeshStandardMaterial({
      color: AF.lin(0x5d6164), metalness: 0.85, roughness: 0.48, envMapIntensity: 0.8,
      side: THREE.DoubleSide
    });

    // 灯芯（棉线，吸酒精后发暗）
    M.wick = new THREE.MeshStandardMaterial({
      color: AF.lin(0x3a2f27), metalness: 0, roughness: 0.95, envMapIntensity: 0.1
    });

    // 二氧化锰粉末（黑色，颗粒感）。transparent 只是为了让它排进透明队列、
    // 能画在液体之后；不透明度是 1，深度照写。
    M.mno2 = new THREE.MeshStandardMaterial({
      color: AF.lin(0x101113), metalness: 0.05, roughness: 0.92, envMapIntensity: 0.22,
      transparent: true, opacity: 1
    });

    // 浓盐酸 / 饱和食盐水 / 浓硫酸 / NaOH 溶液：都无色，靠折射和液面高光
    M.liqClear = AF.liquidGlass(new THREE.MeshPhysicalMaterial({
      color: AF.lin(0x06090b), metalness: 0, roughness: 0.04, transparent: true, opacity: 0.30,
      envMapIntensity: 1.30, clearcoat: 0.3, clearcoatRoughness: 0.04, ior: 1.34,
      side: THREE.DoubleSide, depthWrite: false
    }), 0.9, 0.30, "0.94,0.98,0.99");

    // 浓硫酸：黏稠，折光更强、边缘略带暖黄
    M.liqAcid = AF.liquidGlass(new THREE.MeshPhysicalMaterial({
      color: AF.lin(0x06090b), metalness: 0, roughness: 0.06, transparent: true, opacity: 0.36,
      envMapIntensity: 1.35, clearcoat: 0.35, clearcoatRoughness: 0.05, ior: 1.43,
      side: THREE.DoubleSide, depthWrite: false
    }), 1.0, 0.42, "0.98,0.95,0.86");

    // 酒精（灯内）
    M.liqAlcohol = AF.liquidGlass(new THREE.MeshPhysicalMaterial({
      color: AF.lin(0x06090b), metalness: 0, roughness: 0.04, transparent: true, opacity: 0.24,
      envMapIntensity: 1.25, clearcoat: 0.3, clearcoatRoughness: 0.04, ior: 1.36,
      side: THREE.DoubleSide, depthWrite: false
    }), 0.85, 0.26, "0.95,0.98,1.0");

    // 湿润的淀粉-KI 试纸 / 蓝色石蕊试纸 / 有色布条：颜色由 sim 驱动
    M.paperBase = new THREE.MeshStandardMaterial({
      color: AF.lin(0xf3efe2), metalness: 0, roughness: 0.9, envMapIntensity: 0.15,
      side: THREE.DoubleSide
    });
    var clothTex = AF.makeClothTexture();
    // 干燥布条：哑光、颜色鲜
    M.clothDry = new THREE.MeshStandardMaterial({
      color: AF.lin(0xc4473c), map: clothTex, metalness: 0, roughness: 0.96,
      envMapIntensity: 0.10, side: THREE.DoubleSide
    });
    // 湿润布条：吸水后变深、带一点水光
    M.clothWet = new THREE.MeshStandardMaterial({
      color: AF.lin(0x8e2a24), map: clothTex, metalness: 0, roughness: 0.42,
      envMapIntensity: 0.55, side: THREE.DoubleSide
    });

    // 磨口玻璃塞（分液漏斗上口）——带一点磨砂
    M.groundStopper = new THREE.MeshPhysicalMaterial({
      color: AF.lin(0xdfe9ec), metalness: 0, roughness: 0.26, transparent: true, opacity: 0.30,
      envMapIntensity: 1.2, clearcoat: 0.3, clearcoatRoughness: 0.08, ior: 1.52
    });

    // 聚四氟乙烯活塞（分液漏斗）
    M.ptfe = new THREE.MeshPhysicalMaterial({
      color: AF.lin(0xf4f6f6), metalness: 0, roughness: 0.42, envMapIntensity: 0.55,
      clearcoat: 0.2, clearcoatRoughness: 0.3
    });

    // 天然乳胶管：本身就是半透明的琥珀色，管里走的氯气能透出来。
    // 底纹要用浅色的 —— 深色橡胶底纹会把半透明管压成一圈黑边，看不出是乳胶。
    var latex = AF.canvasTex(512, 512, function (g, w, h) {
      g.fillStyle = "#d9d4cc";
      g.fillRect(0, 0, w, h);
      for (var i = 0; i < 14000; i++) {
        var v = Math.random() > 0.55 ? 255 : 0;
        g.fillStyle = "rgba(" + v + "," + v + "," + v + "," + (Math.random() * 0.06) + ")";
        g.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5);
      }
      g.strokeStyle = "rgba(70,62,54,0.14)";
      g.lineWidth = 2;
      g.beginPath(); g.moveTo(0, h * 0.5); g.lineTo(w, h * 0.5); g.stroke();
    });
    latex.wrapS = latex.wrapT = THREE.RepeatWrapping;
    latex.encoding = THREE.sRGBEncoding;

    M.hose = new THREE.MeshStandardMaterial({
      color: AF.lin(0xcf8f4c), map: latex, roughness: 0.52, metalness: 0.0, envMapIntensity: 0.55,
      transparent: true, opacity: 1.0
    });
    // 乳胶管是半透明的：视线越斜，穿过的胶层越厚。管心透出里面的氯气，
    // 轮廓处是一圈实心的琥珀色 —— 整根管子用同一个不透明度的话，
    // 要么看不见里面的气，要么管子淡得像玻璃。
    M.hose.onBeforeCompile = function (shader) {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <dithering_fragment>",
        [
          "#include <dithering_fragment>",
          "float _hndv = abs(dot(normalize(normal), normalize(vViewPosition)));",
          "gl_FragColor.a = mix(0.24, 0.95, pow(1.0 - clamp(_hndv, 0.0, 1.0), 1.8));"
        ].join("\n")
      );
    };
    M.hose.customProgramCacheKey = function () { return "latexhose1"; };

    // 玻璃导管（细管）
    M.pipe = fresnelGlass(new THREE.MeshPhysicalMaterial({
      color: AF.lin(0x05080a), metalness: 0, roughness: 0.05, roughnessMap: smudge,
      transparent: true, opacity: 0.085, envMapIntensity: 1.7, clearcoat: 0.3,
      clearcoatRoughness: 0.04, ior: 1.52, side: THREE.DoubleSide, depthWrite: false
    }), 0.75, "0.64,0.87,0.91", 0.34, 0.6);

    /* ---- 性质验证区（后排）新增 ---- */

    // 阶梯台：和台面同色的环氧树脂，但略亮一点，让前后两排分得开
    M.riser = new THREE.MeshStandardMaterial({
      color: AF.lin(0x2f3337), metalness: 0, roughness: 0.86, envMapIntensity: 0.10
    });

    // 金属单质
    M.sodium = new THREE.MeshStandardMaterial({
      color: AF.lin(0xd4d8dc), metalness: 0.86, roughness: 0.40, envMapIntensity: 0.95
    });
    M.copper = new THREE.MeshStandardMaterial({
      color: AF.lin(0xc27642), metalness: 1, roughness: 0.30, envMapIntensity: 1.0
    });
    M.ironWire = new THREE.MeshStandardMaterial({
      color: AF.lin(0x70757a), metalness: 1, roughness: 0.38, envMapIntensity: 0.95
    });
    M.zinc = new THREE.MeshStandardMaterial({
      color: AF.lin(0x98a1a9), metalness: 0.95, roughness: 0.46, envMapIntensity: 0.9
    });

    // 燃烧匙：铜质小匙 + 铁丝柄
    M.spoon = new THREE.MeshStandardMaterial({
      color: AF.lin(0xb07a3e), metalness: 1, roughness: 0.34, envMapIntensity: 1.0
    });

    // 细沙（钠燃烧时铺在瓶底，防止瓶底炸裂）
    M.sand = new THREE.MeshStandardMaterial({
      color: AF.lin(0xa8935f), metalness: 0, roughness: 0.97, envMapIntensity: 0.07
    });

    // 白色固体（NaCl）与白色沉淀（AgCl）
    M.nacl = new THREE.MeshStandardMaterial({
      color: AF.lin(0xf1f0ec), metalness: 0, roughness: 0.84, envMapIntensity: 0.18
    });
    M.agcl = new THREE.MeshStandardMaterial({
      color: AF.lin(0xf7f7f5), metalness: 0, roughness: 0.92, envMapIntensity: 0.12,
      transparent: true, opacity: 1
    });

    // 胶头滴管的胶帽
    M.bulb = new THREE.MeshStandardMaterial({
      color: AF.lin(0xb23a2e), metalness: 0, roughness: 0.62, envMapIntensity: 0.35
    });

    // 试管架（木质）
    M.wood = new THREE.MeshStandardMaterial({
      color: AF.lin(0x7d5c38), metalness: 0, roughness: 0.76, envMapIntensity: 0.16
    });

    /* ---- 胶体的丁达尔效应与 Fe(OH)₃ 胶体的制备 ---- */

    // 制备烧杯里的液体：颜色由 sim 驱动（无色 → 浅黄 → 棕黄 → 红褐色 → 聚沉变浑）
    M.liqPrep = AF.liquidDyn(new THREE.MeshPhysicalMaterial({
      color: AF.lin(0x05080a), metalness: 0, roughness: 0.04, transparent: true, opacity: 0.30,
      envMapIntensity: 1.30, clearcoat: 0.3, clearcoatRoughness: 0.04, ior: 1.34,
      depthWrite: false
    }), 0.9);

    // 对照烧杯：NaCl 溶液、蒸馏水（无色）与 CuSO₄ 溶液（蓝色）
    M.liqNaCl = AF.liquidGlass(new THREE.MeshPhysicalMaterial({
      color: AF.lin(0x06090b), metalness: 0, roughness: 0.04, transparent: true, opacity: 0.30,
      envMapIntensity: 1.30, clearcoat: 0.3, clearcoatRoughness: 0.04, ior: 1.34,
      depthWrite: false
    }), 0.9, 0.30, "0.94,0.98,0.99");

    M.liqCuSO4 = AF.liquidGlass(new THREE.MeshPhysicalMaterial({
      color: AF.lin(0x06090b), metalness: 0, roughness: 0.04, transparent: true, opacity: 0.34,
      envMapIntensity: 1.30, clearcoat: 0.3, clearcoatRoughness: 0.04, ior: 1.34,
      depthWrite: false
    }), 1.0, 0.94, "0.20,0.52,0.94", 0.46);

    // 饱和 FeCl₃ 溶液：深棕黄色（实拍近乎黑褐）
    M.liqFeCl3 = AF.liquidGlass(new THREE.MeshPhysicalMaterial({
      color: AF.lin(0x06090b), metalness: 0, roughness: 0.05, transparent: true, opacity: 0.36,
      envMapIntensity: 1.30, clearcoat: 0.3, clearcoatRoughness: 0.05, ior: 1.38,
      depthWrite: false
    }), 1.0, 0.96, "0.52,0.27,0.05", 0.22);

    // 棕色瓶里的液面：必须是"不透射"的实体，才能出现在折射背景里被瓶壁染成棕色
    M.liqFeCl3Solid = new THREE.MeshStandardMaterial({
      color: AF.lin(0x2c1604), metalness: 0, roughness: 0.22, envMapIntensity: 0.35
    });

    // 聚沉后沉在杯底的红褐色 Fe(OH)₃ 沉淀
    M.sediment = new THREE.MeshStandardMaterial({
      color: AF.lin(0x6e2410), metalness: 0, roughness: 0.80, envMapIntensity: 0.22
    });

    // 棕色玻璃瓶壁：漫反射近黑（过 audit），棕色全部来自对折射背景的吸收
    M.amberSolid = AF.liquidGlass(new THREE.MeshPhysicalMaterial({
      color: AF.lin(0x05080a), metalness: 0, roughness: 0.06, transparent: true, opacity: 0.42,
      envMapIntensity: 1.5, clearcoat: 0.4, clearcoatRoughness: 0.04, ior: 1.5,
      depthWrite: false
    }), 1.0, 0.97, "0.40,0.19,0.045");

    // 棕色磨口玻璃塞（实拍与瓶身同色的平顶磨口塞）
    M.amberStopper = new THREE.MeshPhysicalMaterial({
      color: AF.lin(0x5c3009), metalness: 0, roughness: 0.44, envMapIntensity: 0.55,
      clearcoat: 0.25, clearcoatRoughness: 0.3
    });

    // 激光笔：前端深色段、警示环、按钮
    M.laserDark = new THREE.MeshStandardMaterial({
      color: AF.lin(0x1c1e21), metalness: 0.92, roughness: 0.32, envMapIntensity: 0.85
    });
    M.laserButton = new THREE.MeshStandardMaterial({
      color: AF.lin(0x121315), metalness: 0.05, roughness: 0.72, envMapIntensity: 0.25
    });
    var bandTex = AF.canvasTex(256, 64, function (g, w, h) {
      g.fillStyle = "#e8b414";
      g.fillRect(0, 0, w, h);
      g.fillStyle = "#141414";
      for (var i = -2; i < 12; i++) {
        g.beginPath();
        g.moveTo(i * 32, h); g.lineTo(i * 32 + 16, h); g.lineTo(i * 32 + 40, 0); g.lineTo(i * 32 + 24, 0);
        g.closePath(); g.fill();
      }
    });
    bandTex.wrapS = THREE.RepeatWrapping;
    bandTex.encoding = THREE.sRGBEncoding;
    M.laserBand = new THREE.MeshStandardMaterial({
      map: bandTex, metalness: 0.25, roughness: 0.48, envMapIntensity: 0.5
    });

    // 实心玻璃棒：整根都是玻璃，边缘高光要连续
    M.rodGlass = fresnelGlass(new THREE.MeshPhysicalMaterial({
      color: AF.lin(0x05080a), metalness: 0, roughness: 0.04, roughnessMap: smudge,
      transparent: true, opacity: 0.16, envMapIntensity: 1.7, clearcoat: 0.45,
      clearcoatRoughness: 0.03, ior: 1.52, side: THREE.FrontSide, depthWrite: false
    }), 1.15, "0.62,0.86,0.90", 0.85, 0.9);

    return M;
  };

  /* ---------------------------------------------------------- environment */
  AF.buildEnv = function (renderer) {
    var pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();

    var s = new THREE.Scene();
    var room = new THREE.Mesh(
      new THREE.BoxGeometry(24, 14, 24),
      new THREE.MeshBasicMaterial({ color: 0x0a0c0e, side: THREE.BackSide })
    );
    s.add(room);

    function panel(w, h, x, y, z, rx, ry, color, power) {
      var m = new THREE.MeshBasicMaterial({ color: color });
      m.color.multiplyScalar(power);
      var p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
      p.position.set(x, y, z);
      p.rotation.set(rx, ry, 0);
      s.add(p);
      return p;
    }

    // 顶部大面积柔光
    panel(15, 15, 0, 6.9, 0, Math.PI / 2, 0, 0xffffff, 0.80);
    // 左侧冷光
    panel(9, 7.5, -11.9, 2.4, -0.5, 0, Math.PI / 2, 0xd6e6ff, 0.85);
    // 右侧暖光
    panel(9, 7, 11.9, 2.2, -1.5, 0, -Math.PI / 2, 0xffeeda, 0.55);
    // 正前方补光（很弱）
    panel(16, 9, 0, 1.8, 11.9, 0, Math.PI, 0xffffff, 0.16);
    // 细长高光条：玻璃边缘和金属上最出彩的部分
    panel(11, 0.85, 0, 5.35, -11.85, 0, 0, 0xffffff, 7.0);
    panel(0.85, 8, -8.2, 2.8, -10.2, 0, 0.5, 0xffffff, 4.6);
    panel(0.7, 6, 8.6, 3.0, -9.8, 0, -0.5, 0xffffff, 3.6);
    panel(7, 0.55, -2, 4.6, 11.85, 0, Math.PI, 0xffffff, 1.6);

    var rt = pmrem.fromScene(s, 0.03);
    pmrem.dispose();
    s.traverse(function (o) { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
    return rt.texture;
  };

  /* ------------------------------------------------- 接触阴影（把器材"按"在台面上） */
  var _shadowTex = null;
  function shadowTex() {
    if (_shadowTex) return _shadowTex;
    _shadowTex = AF.canvasTex(256, 256, function (g, w, h) {
      var gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      gr.addColorStop(0.0, "rgba(0,0,0,0.88)");
      gr.addColorStop(0.38, "rgba(0,0,0,0.55)");
      gr.addColorStop(0.72, "rgba(0,0,0,0.16)");
      gr.addColorStop(1.0, "rgba(0,0,0,0)");
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
    });
    return _shadowTex;
  }

  AF.contactShadow = function (rx, rz, strength) {
    var m = new THREE.Mesh(
      new THREE.PlaneGeometry(rx * 2, rz * 2),
      new THREE.MeshBasicMaterial({
        map: shadowTex(), transparent: true,
        opacity: strength === undefined ? 0.62 : strength,
        depthWrite: false
      })
    );
    m.rotation.x = -Math.PI / 2;
    m.renderOrder = 1;
    m.userData.isShadow = true;
    return m;
  };

  /* ------------------------------------------------- 沿折线扫掠的圆管（玻璃导管 / 橡胶管） */
  // 折角处用半径 r 的圆角过渡；n 为每个圆角的采样数
  AF.filletPath = function (pts, r, n) {
    var P = pts.map(function (p) { return new THREE.Vector3(p[0], p[1], p[2]); });
    var out = [P[0].clone()];
    for (var i = 1; i < P.length - 1; i++) {
      var a = P[i - 1], b = P[i], c = P[i + 1];
      var d1 = b.clone().sub(a), d2 = c.clone().sub(b);
      var l1 = d1.length(), l2 = d2.length();
      if (l1 < 1e-6 || l2 < 1e-6) continue;
      var rr = Math.min(r, l1 * 0.48, l2 * 0.48);
      d1.normalize(); d2.normalize();
      var p1 = b.clone().addScaledVector(d1, -rr);
      var p2 = b.clone().addScaledVector(d2, rr);
      for (var k = 0; k <= n; k++) {
        var t = k / n, u = 1 - t;
        out.push(new THREE.Vector3(
          p1.x * u * u + b.x * 2 * t * u + p2.x * t * t,
          p1.y * u * u + b.y * 2 * t * u + p2.y * t * t,
          p1.z * u * u + b.z * 2 * t * u + p2.z * t * t
        ));
      }
    }
    out.push(P[P.length - 1].clone());
    return out;
  };

  // 平行移动标架：避免扫掠时管子突然"拧"一下
  AF.frames = function (pts) {
    var T = [], i;
    for (i = 0; i < pts.length; i++) {
      var a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      T.push(b.clone().sub(a).normalize());
    }
    var up = Math.abs(T[0].y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
    var n = new THREE.Vector3().crossVectors(T[0], up).normalize();
    var out = [];
    for (i = 0; i < pts.length; i++) {
      var t = T[i];
      n = n.clone().addScaledVector(t, -n.dot(t)).normalize();
      out.push({ t: t, n: n.clone(), b: new THREE.Vector3().crossVectors(t, n).normalize() });
    }
    return out;
  };

  // radius 可以是数字，也可以是 (t)=>数字，用来做尖嘴
  AF.sweepTube = function (pts, radius, radial) {
    radial = radial || 20;
    var n = pts.length, fr = AF.frames(pts);
    var pos = [], nor = [], uv = [], idx = [];
    var rad = typeof radius === "function" ? radius : function () { return radius; };
    for (var i = 0; i < n; i++) {
      var p = pts[i], N = fr[i].n, B = fr[i].b, r = rad(i / (n - 1));
      for (var j = 0; j <= radial; j++) {
        var a = j / radial * Math.PI * 2;
        var cx = Math.cos(a), sy = Math.sin(a);
        var nx = N.x * cx + B.x * sy, ny = N.y * cx + B.y * sy, nz = N.z * cx + B.z * sy;
        pos.push(p.x + nx * r, p.y + ny * r, p.z + nz * r);
        nor.push(nx, ny, nz);
        uv.push(j / radial, i / (n - 1));
      }
    }
    var w = radial + 1;
    for (i = 0; i < n - 1; i++) {
      for (j = 0; j < radial; j++) {
        var A = i * w + j, Bq = A + 1, C = A + w, Dq = C + 1;
        idx.push(A, Bq, C, Bq, Dq, C);
      }
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    return g;
  };

  // 一步到位：折线 → 圆角 → 圆管
  AF.pipe = function (pts, radius, fillet, radial) {
    var path = fillet > 0 ? AF.filletPath(pts, fillet, 10) : pts.map(function (p) {
      return new THREE.Vector3(p[0], p[1], p[2]);
    });
    return AF.sweepTube(path, radius, radial || 20);
  };

  /* ------------------------------------------------- 酒精灯火焰 */
  var FLAME_RAMP = null;
  function flameRamp() {
    if (!FLAME_RAMP) {
      FLAME_RAMP = [0x9ec8ff, 0xb6d0f4, 0xd8dcee, 0xffd9a8, 0xffb877, 0xff9a4e, 0xc4611c]
        .map(function (h) { return AF.lin(h); });
    }
    return FLAME_RAMP;
  }

  // 酒精灯火焰：外焰淡蓝、焰心深蓝、顶部橙黄；additive + toneMapped:false
  AF.makeFlame = function (h, r, opts) {
    opts = opts || {};
    var n = 28, prof = [], i;
    var pow = opts.pow === undefined ? 0.62 : opts.pow;
    for (i = 0; i <= n; i++) {
      var t = i / n;
      var rr = r * Math.pow(Math.sin(Math.PI * Math.pow(t, pow)), 0.85) * (1 - 0.16 * t);
      prof.push([Math.max(rr, 0.001), t * h]);
    }
    var g = AF.lathe(prof, 30);
    var pos = g.attributes.position, col = [];
    // opts.ramp：自定义色带（十六进制数组，从焰心到外焰）。钠是黄色、氢气在氯气里是苍白色
    var ramp = opts.ramp ? opts.ramp.map(function (h) { return AF.lin(h); }) : flameRamp();
    var lo = opts.lo === undefined ? 0.10 : opts.lo;
    var hi = opts.hi === undefined ? 1.0 : opts.hi;
    for (i = 0; i < pos.count; i++) {
      var f = AF.clamp(lo + (hi - lo) * (pos.getY(i) / h), 0, 1) * (ramp.length - 1);
      var i0 = Math.floor(f), i1 = Math.min(ramp.length - 1, i0 + 1), k = f - i0;
      col.push(AF.lerp(ramp[i0].r, ramp[i1].r, k),
               AF.lerp(ramp[i0].g, ramp[i1].g, k),
               AF.lerp(ramp[i0].b, ramp[i1].b, k));
    }
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    // 火焰是气体，没有硬轮廓：越靠剪影边缘越淡（那里视线穿过的可燃气体最少），
    // 顶端也散开。用自定义着色器而不是 MeshBasicMaterial，就是为了让边缘能淡出去。
    var mat = new THREE.ShaderMaterial({
      uniforms: { uOpacity: { value: opts.opacity === undefined ? 0.56 : opts.opacity } },
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexShader: [
        "varying vec3 vCol; varying vec3 vN; varying vec3 vV; varying float vT;",
        "void main() {",
        "  vCol = color;",
        "  vN = normalize(normalMatrix * normal);",
        "  vec4 mv = modelViewMatrix * vec4(position, 1.0);",
        "  vV = normalize(-mv.xyz);",
        "  vT = uv.y;",
        "  gl_Position = projectionMatrix * mv;",
        "}"
      ].join("\n"),
      fragmentShader: [
        "uniform float uOpacity;",
        "varying vec3 vCol; varying vec3 vN; varying vec3 vV; varying float vT;",
        "void main() {",
        "  float ndv = abs(dot(normalize(vN), normalize(vV)));",
        "  float a = uOpacity * mix(0.05, 1.0, pow(ndv, 1.5));",
        "  a *= smoothstep(0.0, 0.12, vT) * (1.0 - 0.78 * smoothstep(0.62, 1.0, vT));",
        "  gl_FragColor = vec4(vCol, a);",
        "}"
      ].join("\n")
    });
    var mesh = new THREE.Mesh(g, mat);
    mesh.renderOrder = 42;
    mesh.userData.isFlame = true;
    return mesh;
  };

})(window.AF);
