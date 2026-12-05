/* post.js — 自建后处理：亮部提取 → 两次高斯模糊 → 叠加合成（含暗角）
 * r149 UMD 不带 examples/composer，这里全部手写：一张全屏 quad、四个 RT、三个 pass。
 * 关键点：场景先渲染进 HalfFloat RT（材质里的 ACES 已经作用过），
 * 合成时在线性空间叠 bloom，最后手动做 sRGB 编码——ShaderMaterial 不会自动编码。 */
window.AF = window.AF || {};
(function (AF) {
  "use strict";

  var P = {
    enabled: true,
    strength: 0.30,
    threshold: 0.86,
    vignette: 0.26,
    ao: true,
    aoStrength: 0.55,
    aoRadius: 2.8
  };

  var renderer, rtScene, rtA, rtB, quadScene, quadCam, quad;
  var brightMat, blurMat, compMat;
  var W = 1, H = 1;
  // AO：半分辨率"代理深度" + 半球采样
  var rtDepth, rtAO1, rtAO2, aoMat, depthMat;
  var aoKernel = [];
  var AO_HIDE = [];

  function makeRT(w, h, half) {
    var opt = {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      stencilBuffer: false,
      depthBuffer: !!half
    };
    var t = new THREE.WebGLRenderTarget(Math.max(2, w), Math.max(2, h), opt);
    t.texture.generateMipmaps = false;
    t.texture.encoding = THREE.LinearEncoding;
    return t;
  }

  var FS_VERT = [
    "varying vec2 vUv;",
    "void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }"
  ].join("\n");

  P.init = function (r, w, h) {
    renderer = r;
    // 关键：RT 必须按"设备像素"建，main 传进来的是 CSS 像素。
    // 否则 DPR=2 时场景先渲到 CSS 分辨率再拉到 2 倍，整屏糊掉。
    var pr = (renderer.getPixelRatio && renderer.getPixelRatio()) || 1;
    w = Math.max(2, Math.floor(w * pr));
    h = Math.max(2, Math.floor(h * pr));
    W = w; H = h;

    rtScene = makeRT(w, h, true);
    rtScene.texture.encoding = THREE.LinearEncoding;
    // 关键：渲染进离屏缓冲后，画布上的 antialias 就不起作用了，
    // 必须在 RT 上开多重采样，否则所有轮廓都是硬锯齿。
    var gl2 = renderer.capabilities.isWebGL2;
    if (gl2) {
      rtScene.samples = 4;
      // 关键：three r149 给离屏缓冲配的深度默认是 DEPTH_COMPONENT16。
      // 相机 near 0.6 / far 3000 时，60 cm 外的深度分辨力只剩 0.1 cm，
      // 贴在瓶壁上、只浮出 0.025 cm 的标签会和瓶壁打出梳齿纹。
      // 挂一张 24 位深度纹理，MSAA 渲染缓冲才会跟着换成 DEPTH_COMPONENT24。
      // 这张深度纹理没人读（AO 走的是 rtDepth 的颜色通道），只用来提精度。
      rtScene.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    }
    // 半浮点：亮部超过 1 也能保留，bloom 才有"溢光"而不是削顶
    var half = renderer.capabilities.isWebGL2 && renderer.extensions.has("EXT_color_buffer_float");
    if (half) {
      rtScene.texture.type = THREE.HalfFloatType;
    }
    rtA = makeRT(Math.max(2, w >> 2), Math.max(2, h >> 2), false);
    rtB = makeRT(Math.max(2, w >> 2), Math.max(2, h >> 2), false);

    quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    quadScene = new THREE.Scene();
    quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null);
    quad.frustumCulled = false;
    quadScene.add(quad);

    brightMat = new THREE.ShaderMaterial({
      uniforms: { tDiffuse: { value: null }, uThresh: { value: P.threshold } },
      vertexShader: FS_VERT,
      fragmentShader: [
        "uniform sampler2D tDiffuse; uniform float uThresh; varying vec2 vUv;",
        "void main(){",
        "  vec3 c = texture2D(tDiffuse, vUv).rgb;",
        "  float l = max(c.r, max(c.g, c.b));",
        "  float k = smoothstep(uThresh, uThresh + 0.45, l);",
        "  gl_FragColor = vec4(c * k, 1.0);",
        "}"
      ].join("\n"),
      depthTest: false, depthWrite: false, toneMapped: false
    });

    blurMat = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        uDir: { value: new THREE.Vector2(1, 0) },
        uTexel: { value: new THREE.Vector2(0.25 / (w >> 2), 0.25 / (h >> 2)) }
      },
      vertexShader: FS_VERT,
      fragmentShader: [
        "uniform sampler2D tDiffuse; uniform vec2 uDir; varying vec2 vUv;",
        "void main(){",
        "  vec2 t = uDir;",
        "  vec3 s = texture2D(tDiffuse, vUv).rgb * 0.2270270;",
        "  s += texture2D(tDiffuse, vUv + t * 1.3846154).rgb * 0.3162162;",
        "  s += texture2D(tDiffuse, vUv - t * 1.3846154).rgb * 0.3162162;",
        "  s += texture2D(tDiffuse, vUv + t * 3.2307692).rgb * 0.0702703;",
        "  s += texture2D(tDiffuse, vUv - t * 3.2307692).rgb * 0.0702703;",
        "  gl_FragColor = vec4(s, 1.0);",
        "}"
      ].join("\n"),
      depthTest: false, depthWrite: false, toneMapped: false
    });

    compMat = new THREE.ShaderMaterial({
      uniforms: {
        tScene: { value: null },
        tBloom: { value: null },
        tAO: { value: null },
        uStrength: { value: P.strength },
        uVig: { value: P.vignette },
        uExposure: { value: 0.96 },
        uEnc: { value: 1 }
      },
      vertexShader: FS_VERT,
      fragmentShader: [
        "uniform sampler2D tScene; uniform sampler2D tBloom; uniform sampler2D tAO;",
        "uniform float uStrength; uniform float uVig; uniform float uExposure; uniform float uEnc; varying vec2 vUv;",
        "vec3 aces(vec3 x){ x *= uExposure; return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14), 0.0, 1.0); }",
        "vec3 toSRGB(vec3 c){",
        "  vec3 hi = pow(max(c, vec3(0.0)), vec3(0.41666)) * 1.055 - 0.055;",
        "  vec3 lo = c * 12.92;",
        "  return mix(hi, lo, step(c, vec3(0.0031308)));",
        "}",
        "void main(){",
        "  vec4 sc = texture2D(tScene, vUv);",
        "  vec3 bl = texture2D(tBloom, vUv).rgb;",
        "  vec3 c = sc.rgb + bl * uStrength;",
        "  if (uEnc > -1.0) { float _ao = texture2D(tAO, vUv).r; c *= mix(1.0, _ao, 1.0); }",
        "  if (uEnc > 1.5) c = aces(c);",
        // 轻微暗角 + 极淡的胶片颗粒感（用屏幕坐标做确定性噪声，不起帧抖动）
        "  vec2 d = vUv - 0.5;",
        "  float vig = 1.0 - uVig * dot(d, d) * 1.35;",
        "  c *= vig;",
        "  float g = fract(sin(dot(vUv * 1024.0, vec2(12.9898, 78.233))) * 43758.5453);",
        "  c += (g - 0.5) * 0.006;",
        "  if (uEnc > 0.5) c = toSRGB(c);",
        "  gl_FragColor = vec4(c, 1.0);",
        "}"
      ].join("\n"),
      depthTest: false, depthWrite: false, toneMapped: false
    });

    /* ---------------- SSAO ----------------
       不用 DepthTexture（踩过坑：RT 的 depthTexture 读出来恒为 1.0），
       改成把"视空间线性深度"写进颜色缓冲，HalfFloat 保证精度。 */
    var hw = Math.max(2, w >> 1), hh = Math.max(2, h >> 1);
    rtDepth = makeRT(hw, hh, true);
    var halfOK = renderer.capabilities.isWebGL2 && renderer.extensions.has("EXT_color_buffer_float");
    if (halfOK) rtDepth.texture.type = THREE.HalfFloatType;
    if (renderer.capabilities.isWebGL2) rtDepth.samples = 4;
    rtAO1 = makeRT(hw, hh, false);
    rtAO2 = makeRT(hw, hh, false);

    for (var i = 0; i < 16; i++) {
      var v = new THREE.Vector3(
        Math.random() * 2 - 1,
        Math.random() * 2 - 1,
        Math.random() * 0.92 + 0.08
      ).normalize();
      var sc = 0.28 + 0.72 * (i / 15);
      sc *= 0.55 + 0.45 * Math.random();
      v.multiplyScalar(sc);
      aoKernel.push(v);
    }

    depthMat = new THREE.ShaderMaterial({
      uniforms: {},
      vertexShader: [
        "varying float vDist;",
        "void main(){",
        "  vec4 mv = modelViewMatrix * vec4(position, 1.0);",
        "  vDist = -mv.z;",
        "  gl_Position = projectionMatrix * mv;",
        "}"
      ].join("\n"),
      fragmentShader: [
        "varying float vDist;",
        "void main(){ gl_FragColor = vec4(vDist, vDist, vDist, 1.0); }"
      ].join("\n"),
      side: THREE.DoubleSide
    });
    depthMat.userData.aoDepth = true;

    aoMat = new THREE.ShaderMaterial({
      uniforms: {
        tDepth: { value: null },
        uProj: { value: new THREE.Matrix4() },
        uProjInv: { value: new THREE.Matrix4() },
        uRes: { value: new THREE.Vector2(hw, hh) },
        uRadius: { value: P.aoRadius },
        uStrength: { value: P.aoStrength },
        uKernel: { value: aoKernel }
      },
      vertexShader: FS_VERT,
      fragmentShader: [
        "uniform sampler2D tDepth; uniform mat4 uProj; uniform mat4 uProjInv;",
        "uniform vec2 uRes; uniform float uRadius; uniform float uStrength;",
        "uniform vec3 uKernel[16];",
        "varying vec2 vUv;",
        // 从线性深度 + NDC 反算视空间坐标
        "vec3 viewPos(vec2 uv){",
        "  float d = texture2D(tDepth, uv).r;",
        "  if (d <= 0.0001) return vec3(0.0, 0.0, -9999.0);",
        "  float vz = -d;",
        "  float ndcZ = (uProj[2][2] * vz + uProj[3][2]) / (-vz);",
        "  vec4 c = vec4(uv * 2.0 - 1.0, ndcZ, 1.0);",
        "  vec4 p = uProjInv * c;",
        "  return p.xyz / p.w;",
        "}",
        "void main(){",
        "  float d0 = texture2D(tDepth, vUv).r;",
        "  if (d0 <= 0.0001) { gl_FragColor = vec4(1.0); return; }",
        "  vec3 p = viewPos(vUv);",
        // 法线用"两侧里深度差更小的那一侧"重建：在液面与器壁的折线处，
        // 单侧差分会把法线翻到另一个半球，AO 就会沿折线出现一格一格的黑块。
        "  vec3 px1 = viewPos(vUv + vec2(1.0 / uRes.x, 0.0));",
        "  vec3 px0 = viewPos(vUv - vec2(1.0 / uRes.x, 0.0));",
        "  vec3 py1 = viewPos(vUv + vec2(0.0, 1.0 / uRes.y));",
        "  vec3 py0 = viewPos(vUv - vec2(0.0, 1.0 / uRes.y));",
        "  vec3 dx = abs(px1.z - p.z) < abs(p.z - px0.z) ? px1 - p : p - px0;",
        "  vec3 dy = abs(py1.z - p.z) < abs(p.z - py0.z) ? py1 - p : p - py0;",
        "  vec3 n = normalize(cross(dx, dy));",
        "  if (n.z < 0.0) n = -n;",
        "  vec3 up = abs(n.z) < 0.99 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);",
        "  vec3 t = normalize(cross(up, n));",
        "  vec3 b = cross(n, t);",
        "  mat3 tbn = mat3(t, b, n);",
        "  float occ = 0.0;",
        "  for (int i = 0; i < 16; i++) {",
        "    vec3 sp = p + tbn * uKernel[i] * uRadius;",
        "    vec4 off = uProj * vec4(sp, 1.0);",
        "    off.xyz /= off.w;",
        "    vec2 suv = off.xy * 0.5 + 0.5;",
        "    if (suv.x < 0.002 || suv.x > 0.998 || suv.y < 0.002 || suv.y > 0.998) continue;",
        "    float sd = texture2D(tDepth, suv).r;",
        "    if (sd <= 0.0001) continue;",
        "    float sz = -sd;",
        // 采样点的屏幕上如果存在比它更靠近相机的实体，就算被遮挡
        "    float diff = sp.z - sz;",
        "    float rangeCheck = smoothstep(0.0, 1.0, uRadius / max(0.0001, abs(diff)));",
        "    occ += (diff > 0.05 ? 1.0 : 0.0) * rangeCheck;",
        "  }",
        "  float ao = 1.0 - (occ / 16.0) * uStrength;",
        "  gl_FragColor = vec4(ao, ao, ao, 1.0);",
        "}"
      ].join("\n"),
      depthTest: false, depthWrite: false, toneMapped: false
    });

    return P;
  };

  P.setAOIgnore = function (list) { AO_HIDE = list || []; };

  // 调试：读回 AO 深度 RT 的像素（BasicDepthPacking 把深度打包进 RGBA）
  P.probeDepth = function (x, y) {
    var b = new Uint8Array(4);
    renderer.readRenderTargetPixels(rtDepth, x, y, 1, 1, b);
    return [b[0], b[1], b[2], b[3]];
  };
  P.hasDepthTexture = function () { return !!(rtDepth && rtDepth.depthTexture); };
  P.size = function () { return [W, H]; };

  P.resize = function (w, h) {
    if (!renderer) return;
    var pr2 = (renderer.getPixelRatio && renderer.getPixelRatio()) || 1;
    w = Math.max(2, Math.floor(w * pr2));
    h = Math.max(2, Math.floor(h * pr2));
    W = w; H = h;
    rtScene.setSize(w, h);
    var qw = Math.max(2, w >> 2), qh = Math.max(2, h >> 2);
    rtA.setSize(qw, qh);
    rtB.setSize(qw, qh);
    if (blurMat) blurMat.uniforms.uTexel.value.set(0.25 / qw, 0.25 / qh);
    if (rtDepth) {
      var hw = Math.max(2, w >> 1), hh = Math.max(2, h >> 1);
      rtDepth.setSize(hw, hh);
      rtAO1.setSize(hw, hh);
      rtAO2.setSize(hw, hh);
      aoMat.uniforms.uRes.value.set(hw, hh);
    }
  };

  function pass(mat, target) {
    quad.material = mat;
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(quadScene, quadCam);
  }

  // 主渲染：场景 → 亮部 → 横向模糊 → 纵向模糊 → 合成到画布
  P.render = function (scene, camera) {
    if (!P.enabled) {
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
      return;
    }
    // ---- AO：先把场景按"全不透明"渲染一遍深度 ----
    if (P.ao) {
      var hid = [];
      for (var hi = 0; hi < AO_HIDE.length; hi++) {
        if (AO_HIDE[hi] && AO_HIDE[hi].visible) { AO_HIDE[hi].visible = false; hid.push(AO_HIDE[hi]); }
      }
      var keepOverride = scene.overrideMaterial;
      scene.overrideMaterial = depthMat;
      renderer.setRenderTarget(rtDepth);
      renderer.clear();
      renderer.render(scene, camera);
      scene.overrideMaterial = keepOverride;
      for (var hj = 0; hj < hid.length; hj++) hid[hj].visible = true;
      P._aoCalls = renderer.info.render.calls;
      P._aoTris = renderer.info.render.triangles;

      aoMat.uniforms.tDepth.value = rtDepth.texture;
      aoMat.uniforms.uProj.value.copy(camera.projectionMatrix);
      aoMat.uniforms.uProjInv.value.copy(camera.projectionMatrixInverse);
      aoMat.uniforms.uRadius.value = P.aoRadius;
      aoMat.uniforms.uStrength.value = P.aoStrength;
      pass(aoMat, rtAO1);

      blurMat.uniforms.uDir.value.set(1.4, 0);
      blurMat.uniforms.tDiffuse.value = rtAO1.texture;
      pass(blurMat, rtAO2);
      blurMat.uniforms.uDir.value.set(0, 1.4);
      blurMat.uniforms.tDiffuse.value = rtAO2.texture;
      pass(blurMat, rtAO1);
    }

    renderer.setRenderTarget(rtScene);
    renderer.clear();
    renderer.render(scene, camera);

    brightMat.uniforms.tDiffuse.value = rtScene.texture;
    brightMat.uniforms.uThresh.value = P.threshold;
    pass(brightMat, rtA);

    blurMat.uniforms.uDir.value.set(1.6, 0);
    blurMat.uniforms.tDiffuse.value = rtA.texture;
    pass(blurMat, rtB);

    blurMat.uniforms.uDir.value.set(0, 1.6);
    blurMat.uniforms.tDiffuse.value = rtB.texture;
    pass(blurMat, rtA);

    compMat.uniforms.tScene.value = rtScene.texture;
    compMat.uniforms.tBloom.value = rtA.texture;
    if (compMat.uniforms.tAO) compMat.uniforms.tAO.value = P.ao ? rtAO1.texture : null;
    compMat.uniforms.uStrength.value = P.strength;
    compMat.uniforms.uVig.value = P.vignette;
    compMat.uniforms.uExposure.value = renderer.toneMappingExposure;
    pass(compMat, null);
  };

  P.setEnc = function (n) {
    if (compMat) compMat.uniforms.uEnc.value = n;
    return n;
  };

  P.debugTargets = function () {
    return rtScene ? { scene: rtScene } : {};
  };

  AF.Post = P;
})(window.AF);
