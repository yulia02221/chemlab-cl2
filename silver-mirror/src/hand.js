/* hand.js — 手：每种操作一种握法，手指一直收到真正贴住器材为止 */
window.AF = window.AF || {};
(function (AF) {
  "use strict";

  var V3 = THREE.Vector3, Q = THREE.Quaternion;
  var H = {
    ready: false, err: null, root: null, bones: {}, baseQ: {},
    restM: {}, restP: {}, parentOf: {}, cum: {}, ref: null,
    spec: null, prof: null, phase: "", pt: 0,
    kf: 0, kt: 0, kfT: 1, ktT: 1, push: 0, holdFor: 0, propObj: null,
    meshes: [], frame: null, frameM: new Float32Array(16)
  };
  var AX = new V3(1, 0, 0), AY = new V3(0, 1, 0), AZ = new V3(0, 0, 1);
  var IDENT = new Q();
  var _v1 = new V3(), _v2 = new V3(), _v3 = new V3(), _q = new Q(), _q2 = new Q();
  var FOUR = ["index", "middle", "ring", "pinky"];
  var FINGERS = ["thumb", "index", "middle", "ring", "pinky"];

  // 骨架实测（模型空间，1 单位 ≈ 1 mm 放大 16 倍后）：
  //   手指沿 +Y，手心法线 +Z，拇指在 -X、小指在 +X，小臂沿 -Y
  var PALM_T = 0.80;      // 手心表面比掌骨关节前出这么多
  var PAD_R = 0.62;       // 指肚半径
  var TIP_LEN = 1.05;     // 指尖在末节关节前出这么多
  var AWAY = 15;          // 伸手 / 撤手时离器材多远
  var WRIST_MAX = 0.90;   // 手腕最多弯这么多（弧度）

  // 每种握法"握到底"时各指各节的弯曲角（弧度）。solve() 会一路收到指肚碰到器材为止。
  // four  = 四指三节的弯曲角（绕模型 X 轴，正角 = 朝手心卷）
  // thumb = y / z 是拇指根部绕模型 Y / Z 轴的摆动角，curl 是三节的弯曲角（同样绕 X 轴）
  //         每一项都是 [张开, 握合] 两个值
  var PROFILE = {
    // 握瓶：四指环过去，拇指从另一侧合过来
    wrap: {
      four: {
        index:  [1.05, 1.25, 0.85],
        middle: [1.10, 1.30, 0.90],
        ring:   [1.12, 1.30, 0.90],
        pinky:  [1.15, 1.30, 0.90]
      },
      thumb: { y: [0, 0], z: [0, 0], curl: [[-0.55, -0.25, -0.15], [0.75, 0.60, 0.45]] }
    },
    // 捏：拇指与食指对合，中指跟一点，其余收拢（试纸、火柴、瓶塞）
    pinch: {
      four: {
        index:  [0.72, 0.95, 0.60],
        middle: [0.86, 1.00, 0.65],
        ring:   [1.00, 1.05, 0.70],
        pinky:  [1.06, 1.08, 0.72]
      },
      thumb: { y: [0.15, 0.45], z: [0, -0.15], curl: [[0, 0, 0], [0.10, 0.15, 0.10]] }
    },
    // 旋塞：拇指、食指、中指三指捏住手柄转动
    key: {
      four: {
        index:  [0.60, 0.84, 0.52],
        middle: [0.66, 0.86, 0.52],
        ring:   [1.00, 1.04, 0.68],
        pinky:  [1.06, 1.06, 0.72]
      },
      thumb: { y: [0.15, 0.42], z: [0, -0.12], curl: [[0, 0, 0], [0.08, 0.12, 0.08]] }
    }
  };
  H.PROFILE = PROFILE;

  function b64buf(b64) {
    var bin = atob(b64), n = bin.length, a = new Uint8Array(n);
    for (var i = 0; i < n; i++) a[i] = bin.charCodeAt(i);
    return a.buffer;
  }

  function ghostMaterial() {
    var m = new THREE.MeshPhysicalMaterial({
      color: AF.lin(0xe6ebef),
      transparent: true,
      opacity: 0.19,
      roughness: 0.34,
      metalness: 0,
      clearcoat: 0.6,
      clearcoatRoughness: 0.25,
      side: THREE.FrontSide,
      depthWrite: false,
      emissive: AF.lin(0x151a1e),
      emissiveIntensity: 0.8
    });
    m.onBeforeCompile = function (shader) {
      // 小臂那一头是截断的，越靠近断口越透明，看上去像是从画面外伸进来的
      shader.vertexShader = "varying float vFade;\n" + shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n  vFade = smoothstep(0.0, 0.62, position.y);"
      );
      shader.fragmentShader = "varying float vFade;\n" + shader.fragmentShader.replace(
        "#include <dithering_fragment>",
        [
          "#include <dithering_fragment>",
          "float _fr = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.0);",
          "gl_FragColor.rgb += vec3(0.94, 0.96, 0.98) * _fr * 0.80;",
          "gl_FragColor.a = clamp(gl_FragColor.a + _fr * 0.40, 0.0, 0.86) * vFade;"
        ].join("\n")
      );
    };
    m.customProgramCacheKey = function () { return "ghosthand4"; };
    return m;
  }

  // 只写深度、不写颜色的一遍：先把手的最外层轮廓钉进深度缓冲，
  // 后面那遍半透明的颜色就只会画在最外面这一层上。
  // 不这样做的话，DoubleSide + depthWrite:false 会让手指的背面、掌心的内壁
  // 一层层叠着半透明地画出来，轮廓一多就像手上挂了一圈线条。
  function depthOnlyMaterial() {
    return new THREE.MeshBasicMaterial({
      colorWrite: false, depthWrite: true, transparent: true
    });
  }

  H.load = function (cb) {
    if (!window.__HAND_GLB_B64) { H.err = "no data"; return; }
    if (!THREE.GLTFLoader) { H.err = "no loader"; return; }
    try {
      var loader = new THREE.GLTFLoader();
      loader.parse(b64buf(window.__HAND_GLB_B64), "", function (gltf) {
        var g = gltf.scene;
        var mat = ghostMaterial();
        var dmat = depthOnlyMaterial();
        H.meshes = [];
        g.traverse(function (o) {
          if (o.isMesh) {
            o.material = mat;
            o.castShadow = false;
            o.receiveShadow = false;
            o.frustumCulled = false;
            o.renderOrder = 70;
            H.meshes.push(o);
            // 深度预通道：同一个蒙皮网格再画一遍，只写深度
            if (o.isSkinnedMesh) {
              var d = new THREE.SkinnedMesh(o.geometry, dmat);
              d.bind(o.skeleton, o.bindMatrix);
              d.frustumCulled = false;
              d.renderOrder = 69;
              d.castShadow = false;
              d.receiveShadow = false;
              o.parent.add(d);
              H.meshes.push(d);
            }
          }
          if (o.isBone) {
            H.bones[o.name] = o;
            H.baseQ[o.name] = o.quaternion.clone();
          }
        });
        H.root = new THREE.Group();
        H.root.add(g);
        H.root.visible = false;
        // 模型原始尺寸约 1.5 × 3.6（手 + 一段前臂），按 1 单位 ≈ 1 cm 放大到成人手的大小
        g.scale.setScalar(16);
        if (AF.app && AF.app.scene) AF.app.scene.add(H.root);
        measure();
        H.ready = true;
        if (cb) cb(null, H);
      }, function (e) {
        H.err = (e && e.message) || String(e);
        if (cb) cb(H.err);
      });
    } catch (e) {
      H.err = e.message;
      if (cb) cb(H.err);
    }
  };

  /* ------------------------------------------------------------- 摆姿势 */
  // 骨骼的静止朝向（模型空间）量一次就够了，之后所有姿势都写成"模型空间里绕某轴转多少"，
  // 再换算回骨骼自己的局部四元数——这样不依赖骨骼局部轴的朝向。
  function setBone(n, C) {
    var Cp = H.cum[H.parentOf[n]] || IDENT;
    _q.copy(H.restP[n]).invert();
    _q.multiply(_q2.copy(Cp).invert());
    _q.multiply(C);
    _q.multiply(H.restM[n]);
    H.bones[n].quaternion.copy(_q);
  }

  function applyPose(prof, kf, kt, foreC) {
    var i, j, s, a, n, C;
    H.cum = {};
    H.cum.forearm = foreC || IDENT; setBone("forearm", H.cum.forearm);
    H.cum.hand = IDENT;         setBone("hand", IDENT);
    for (i = 0; i < FOUR.length; i++) {
      a = prof.four[FOUR[i]];
      s = 0;
      for (j = 0; j < 3; j++) {
        s += a[j] * kf;
        n = FOUR[i] + "_0" + (j + 1);
        C = new Q().setFromAxisAngle(AX, s);
        H.cum[n] = C;
        setBone(n, C);
      }
    }
    a = prof.thumb;
    var sw = new Q().setFromAxisAngle(AY, AF.lerp(a.y[0], a.y[1], kt))
      .multiply(new Q().setFromAxisAngle(AZ, AF.lerp(a.z[0], a.z[1], kt)));
    s = 0;
    for (j = 0; j < 3; j++) {
      s += AF.lerp(a.curl[0][j], a.curl[1][j], kt);
      n = "thumb_0" + (j + 1);
      C = new Q().copy(sw).multiply(new Q().setFromAxisAngle(AX, s));
      H.cum[n] = C;
      setBone(n, C);
    }
  }

  function bonePos(n) { return H.bones[n].getWorldPosition(new V3()); }

  function tipOf(f) {
    var p3 = bonePos(f + "_03"), p2 = bonePos(f + "_02");
    return p3.addScaledVector(p3.clone().sub(p2).normalize(), TIP_LEN);
  }

  // 捏合握法里拇指尖要去够食指尖：拇指根部的摆动角直接搜出来，不靠手调
  function fitThumb(prof) {
    var open = { four: prof.four, thumb: { y: [0, 0], z: [0, 0], curl: [[0, 0, 0], [0, 0, 0]] } };
    applyPose(open, 1, 1);
    H.root.updateMatrixWorld(true);
    // 拇指尖落在食指尖偏小指一侧一点，两指之间正好夹住器材
    var target = tipOf("index").add(new V3(0.62, 0, 0));
    var best = null, r, y, z, d, cy, cz;
    for (var pass = 0; pass < 3; pass++) {
      r = pass === 0 ? 0.2 : (pass === 1 ? 0.06 : 0.02);
      cy = best ? best.y : 0.35;
      cz = best ? best.z : -0.10;
      for (y = cy - 5 * r; y <= cy + 5 * r + 1e-9; y += r) {
        for (z = cz - 5 * r; z <= cz + 5 * r + 1e-9; z += r) {
          prof.thumb.y[1] = y;
          prof.thumb.z[1] = z;
          applyPose(prof, 1, 1);
          H.root.updateMatrixWorld(true);
          d = tipOf("thumb").distanceTo(target);
          if (!best || d < best.d) best = { y: y, z: z, d: d };
        }
      }
    }
    prof.thumb.y[1] = best.y;
    prof.thumb.z[1] = best.z;
    prof.thumb.y[0] = best.y * 0.3;
    prof.thumb.z[0] = best.z * 0.3;
    return best;
  }

  // 在手的局部坐标系里量出几个参考点（手心表面、捏合点、小臂指向）
  function measure() {
    H.root.rotation.set(0, 0, 0);
    H.root.position.set(0, 0, 0);
    H.root.updateMatrixWorld(true);
    Object.keys(H.bones).forEach(function (n) {
      var b = H.bones[n];
      H.restM[n] = b.getWorldQuaternion(new Q());
      H.restP[n] = b.parent.getWorldQuaternion(new Q());
      H.parentOf[n] = b.parent.name;
    });
    var kn = bonePos("index_01").add(bonePos("pinky_01")).multiplyScalar(0.5);
    var palm = kn.clone().lerp(bonePos("hand"), 0.22);
    palm.z += PALM_T;
    H.ref = {
      palm: palm,
      fore: bonePos("hand").sub(bonePos("forearm")).normalize()
    };
    H.ref.elbow = H.ref.fore.clone().multiplyScalar(-1);   // 手腕 → 手肘
    H.fit = { pinch: fitThumb(PROFILE.pinch), key: fitThumb(PROFILE.key) };
    applyPose(PROFILE.pinch, 1, 1);
    H.root.updateMatrixWorld(true);
    var tt = tipOf("thumb"), it = tipOf("index");
    H.ref.pinch = tt.clone().add(it).multiplyScalar(0.5);
    H.ref.thumbTip = tt;
    H.ref.indexTip = it;
    applyPose(PROFILE.pinch, 0, 0);
    H.root.updateMatrixWorld(true);
  }

  // 手腕：手掌跟着器材走，小臂尽量保持世界坐标里指定的方向（弯折角有上限）
  function wristC(rootQ, f0) {
    if (!f0) return IDENT;
    var cur = _v1.copy(H.ref.elbow).applyQuaternion(rootQ);
    var want = _v2.copy(f0).normalize();
    var q = new Q().setFromUnitVectors(cur, want);
    var ang = 2 * Math.acos(Math.min(1, Math.abs(q.w)));
    if (ang > WRIST_MAX) {
      var ax = new V3(q.x, q.y, q.z);
      if (ax.lengthSq() < 1e-10) return IDENT;
      ax.normalize();
      q.setFromAxisAngle(ax, WRIST_MAX);
    }
    return new Q().copy(rootQ).invert().multiply(q).multiply(rootQ);
  }

  /* ------------------------------------------------------------- 接触求解 */
  function distAxis(p, c, a) {
    var d = _v1.copy(p).sub(c);
    d.addScaledVector(a, -d.dot(a));
    return d.length();
  }

  // 这些手指里只要有一节（或指尖）伸进了以 c 为轴、r 为半径的圆柱里就算穿模
  function hits(c, a, r, list) {
    var lim = r + PAD_R;
    for (var i = 0; i < list.length; i++) {
      var f = list[i];
      for (var j = 1; j <= 3; j++) {
        var b = H.bones[f + "_0" + j];
        if (b && distAxis(b.getWorldPosition(_v2), c, a) < lim) return true;
      }
      if (distAxis(tipOf(f), c, a) < lim) return true;
    }
    return false;
  }

  // 由器材的局部坐标算出：轴线上的点 c、轴向 a、手心所在的一侧 s、手的朝向 q
  //   模型空间：X = 拇指→小指（沿器材轴线）、Z = 手心法线（指向轴线）、Y = 手指方向
  function frameOf(o) {
    o.obj.updateMatrixWorld(true);
    // 器材没动就沿用上一帧算好的坐标系：数值上的微小抖动不该传到手上
    var e = o.obj.matrixWorld.elements, fm = H.frameM, same = H.frame && H.frameObj === o.obj;
    if (same) {
      for (var i = 0; i < 16; i++) { if (Math.abs(e[i] - fm[i]) > 1e-7) { same = false; break; } }
    }
    if (same) return H.frame;
    for (var j = 0; j < 16; j++) fm[j] = e[j];
    H.frameObj = o.obj;

    var m = o.obj.matrixWorld;
    var c = new V3().copy(o.center).applyMatrix4(m);
    var a = new V3().copy(o.axis).transformDirection(m);
    var s;
    if (o.forearm && !o.side) {
      // 小臂指向固定在世界坐标里：器材怎么转，手都从同一个方向伸过来
      var f = new V3().copy(o.forearm);
      f.addScaledVector(a, -f.dot(a));
      if (f.lengthSq() < 1e-6) f.set(1, 0, 0).addScaledVector(a, -a.x);
      f.normalize();
      s = new V3().crossVectors(a, f);
    } else {
      s = new V3().copy(o.side).transformDirection(m);
      s.addScaledVector(a, -s.dot(a));
    }
    s.normalize();
    var Z = s.clone().multiplyScalar(-1);
    var X = a.clone();
    var Y = new V3().crossVectors(Z, X);
    var q = new Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
    H.frame = { c: c, a: a, s: s, q: q };
    return H.frame;
  }

  function pose(o, f, kf, kt, push, away) {
    H.root.quaternion.copy(f.q);
    H.root.position.set(0, 0, 0);
    applyPose(H.prof, kf, kt, null);
    H.root.updateMatrixWorld(true);
    var wrap = o.profile === "wrap";
    var ref = wrap ? H.ref.palm : H.ref.pinch;
    _v3.copy(f.c);
    if (wrap) _v3.addScaledVector(f.s, o.radius + PALM_T + push);
    else if (o.reach) _v3.sub(_v2.copy(o.reach).applyQuaternion(f.q));
    H.root.position.copy(_v3).sub(_v2.copy(ref).applyMatrix4(H.root.matrixWorld));
    if (away) H.root.position.addScaledVector(f.s, away);
    H.root.updateMatrixWorld(true);

    // 手腕：手掌钉在器材上不动，小臂绕手腕转向指定方向
    var wc = wristC(f.q, o.forearm || H.defFore);
    if (wc) {
      var w0 = bonePos("hand");
      applyPose(H.prof, kf, kt, wc);
      H.root.updateMatrixWorld(true);
      H.root.position.add(w0.sub(bonePos("hand")));
      H.root.updateMatrixWorld(true);
    }
  }

  // 先把手摆到器材旁边，再把手指一路收到贴住为止
  function solve(o) {
    var f = frameOf(o);
    H.prof = PROFILE[o.profile] || PROFILE.wrap;
    var push = 0, i, k, best;
    if (o.profile === "wrap") {
      pose(o, f, 0, 0, 0, 0);
      for (i = 0; i < 60 && hits(f.c, f.a, o.radius, FINGERS); i++) {
        push += 0.12;
        pose(o, f, 0, 0, push, 0);
      }
      best = 0;
      for (i = 0; i <= 30; i++) {
        k = i / 30;
        pose(o, f, k, 0, push, 0);
        if (hits(f.c, f.a, o.radius, FOUR)) break;
        best = k;
      }
      H.kfT = best;
      best = 0;
      for (i = 0; i <= 30; i++) {
        k = i / 30;
        pose(o, f, H.kfT, k, push, 0);
        if (hits(f.c, f.a, o.radius, ["thumb"])) break;
        best = k;
      }
      H.ktT = best;
    } else {
      // 捏：指尖直接夹住器材中心，不做接触求解
      H.kfT = 1; H.ktT = 1;
      pose(o, f, 1, 1, 0, 0);
    }
    H.push = push;
    return f;
  }

  function attachProp(o) {
    if (H.propObj) { H.root.remove(H.propObj); H.propObj = null; }
    if (!o.prop) return;
    H.propObj = o.prop;
    H.root.add(o.prop);
    o.prop.position.copy(H.ref.pinch);
    if (o.propRot) o.prop.rotation.copy(o.propRot);
    if (o.propPos) o.prop.position.add(o.propPos);
    o.prop.updateMatrixWorld(true);
  }

  /* ------------------------------------------------------------------ API */
  // o.obj      器材
  // o.center   器材局部坐标里轴线上的一点
  // o.axis     器材局部坐标里的轴向（拇指→小指沿它排开）
  // o.side     器材局部坐标里"从轴线指向手心"的方向；与 axis 垂直
  // o.forearm  或者给世界坐标里小臂的指向，由它定 side（器材转动时手不跟着甩）
  // o.radius   抓握处的半径（世界单位），只有 wrap 用
  // o.profile  "wrap" | "pinch" | "key"
  // o.reach    捏合点到器材中心的偏移（模型空间），用来让火柴头正好碰到灯芯
  // o.prop     夹在手里的东西（会挂到手的捏合点上）
  // o.hold     保持多少秒后松手
  H.defFore = new V3(0.85, -0.05, 0.5);

  H.grip = function (o) {
    if (!H.ready || !H.ref) return false;
    if (!o || !o.obj) return false;
    if (!o.center) o.center = new V3(0, 0, 0);
    if (!o.axis) o.axis = new V3(0, 1, 0);
    if (!o.side && !o.forearm) o.forearm = H.defFore;
    H.spec = o;
    H.frame = null;
    H.weldObj = null;
    solve(o);
    attachProp(o);
    H.phase = "approach";
    H.pt = 0;
    H.kf = 0; H.kt = 0;
    H.holdFor = o.hold === undefined ? 2.2 : o.hold;
    H.root.visible = true;
    return true;
  };

  H.release = function () {
    if (!H.root || !H.root.visible) return;
    if (H.phase === "release") return;
    H.phase = "release";
    H.pt = 0;
    H.weldObj = null;
  };

  // 握住之后把手"焊"在器材上：记下这一刻手相对器材的矩阵，之后每帧只跟着器材走。
  // 继续每帧重新解算的话，器材的微小转动会被"掌心参考点 → 指尖"这段长力臂放大，
  // 手看起来就一直在抖。
  var _wm = new THREE.Matrix4(), _wp = new V3(), _wq = new Q(), _ws = new V3();
  function weld(o) {
    o.obj.updateMatrixWorld(true);
    H.weldObj = o.obj;
    H.weldInv = new THREE.Matrix4().copy(o.obj.matrixWorld).invert();
    H.weldLocal = new THREE.Matrix4().multiplyMatrices(H.weldInv, H.root.matrixWorld);
  }
  function followWeld() {
    if (!H.weldObj) return false;
    H.weldObj.updateMatrixWorld(true);
    _wm.multiplyMatrices(H.weldObj.matrixWorld, H.weldLocal);
    _wm.decompose(_wp, _wq, _ws);
    H.root.position.copy(_wp);
    H.root.quaternion.copy(_wq);
    H.root.updateMatrixWorld(true);
    return true;
  }

  H.tick = function (dt) {
    if (!H.root || !H.root.visible || !H.spec) return;
    var o = H.spec;
    H.pt += dt;
    var f = frameOf(o);

    if (H.phase === "approach") {
      var k = AF.clamp(H.pt / 0.34, 0, 1);
      var e = 1 - Math.pow(1 - k, 3);
      pose(o, f, 0, 0, H.push, (1 - e) * AWAY);
      if (k >= 1) { H.phase = "close"; H.pt = 0; }
      return;
    }

    if (H.phase === "close") {
      var kc = AF.clamp(H.pt / 0.32, 0, 1);
      var ec = kc * kc * (3 - 2 * kc);
      H.kf = H.kfT * ec;
      H.kt = H.ktT * ec;
      pose(o, f, H.kf, H.kt, H.push, 0);
      if (kc >= 1) { H.phase = "hold"; H.pt = 0; weld(o); }
      return;
    }

    if (H.phase === "hold") {
      H.holdFor -= dt;
      followWeld();
      if (H.holdFor <= 0) { H.phase = "release"; H.pt = 0; H.weldObj = null; }
      return;
    }

    var kr = AF.clamp(H.pt / 0.26, 0, 1);
    pose(o, f, H.kfT * (1 - kr), H.ktT * (1 - kr), H.push, kr * 10);
    if (kr >= 1) H.hide();
  };

  H.hide = function () {
    if (!H.root) return;
    H.root.visible = false;
    H.spec = null;
    H.phase = "";
    H.weldObj = null;
    if (H.propObj) { H.root.remove(H.propObj); H.propObj = null; }
  };

  H.isReady = function () { return H.ready; };
  H.isBusy = function () { return !!(H.root && H.root.visible && H.phase !== "hold"); };

  /* 调试：直接跳到握合完成的样子（无头截图用） */
  H.snap = function () {
    if (!H.spec) return false;
    H.phase = "hold";
    H.holdFor = 1e9;
    H.pt = 0;
    H.kf = H.kfT; H.kt = H.ktT;
    pose(H.spec, frameOf(H.spec), H.kfT, H.ktT, H.push, 0);
    weld(H.spec);
    return true;
  };

  H.report = function () {
    if (!H.spec) return null;
    var f = frameOf(H.spec), out = { kf: H.kfT, kt: H.ktT, push: H.push, d: {} };
    for (var i = 0; i < FINGERS.length; i++) {
      var n = FINGERS[i];
      out.d[n] = +distAxis(tipOf(n), f.c, f.a).toFixed(2);
    }
    return out;
  };

  AF.Hand = H;
})(window.AF);
