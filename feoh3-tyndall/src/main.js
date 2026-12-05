/* main.js — 场景、相机、交互、主循环（胶体的丁达尔效应与 Fe(OH)₃ 胶体的制备） */
(function () {
  "use strict";
  var AF = window.AF;
  var G = AF.G, H = AF.H;
  var canvas = document.getElementById("view");
  var failEl = document.getElementById("fail");
  function $(id) { return document.getElementById(id); }

  var renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas: canvas, antialias: true, alpha: true,
      powerPreference: "high-performance"
    });
  } catch (err) {
    failEl.hidden = false;
    return;
  }
  if (!renderer.capabilities.isWebGL2) {
    failEl.hidden = false;
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.94;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearAlpha(0);
  AF.aniso = renderer.capabilities.getMaxAnisotropy();

  /* ------------------------------------------------------------- scene */
  var scene = new THREE.Scene();
  scene.environment = AF.buildEnv(renderer);

  var camera = new THREE.PerspectiveCamera(34, 1, 0.6, 3000);

  var M = AF.buildMaterials();
  var lab = AF.buildLab(scene, M);
  var vfx = AF.VFX.build(scene, M, lab);
  var sim = new AF.Sim();

  // 装配：零件的"装好位置"就是 lab 里的初始位置，先记下来再谈别的
  if (AF.Assembly) AF.Assembly.init(lab);

  /* ------------------------------------------------ 背景通道（玻璃折射） */
  // three.js 的 transmission 会把所有透明/透射物体排除在背景之外，
  // 瓶内的滴管、液面会整根消失。这里改为自建通道：只隐藏玻璃器皿本身，
  // 其余物体全部渲染进去，再在玻璃着色器里做屏幕空间采样。
  var bgSize = new THREE.Vector2();
  var bgTarget = new THREE.WebGLRenderTarget(720, 450, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
    depthBuffer: true,
    stencilBuffer: false
  });
  bgTarget.texture.encoding = THREE.sRGBEncoding;
  // 折射背景是半分辨率的，不开多重采样的话，器壁、液面这些缓坡轮廓会在里面
  // 碎成台阶，被液体着色器按法线偏移放大后沿液面远侧弧线显出一排锯齿。
  if (renderer.capabilities.isWebGL2) bgTarget.samples = 4;
  AF.refr.tex.value = bgTarget.texture;
  AF.refr.amount.value = 0.38;

  function sizeBgTarget() {
    renderer.getDrawingBufferSize(bgSize);
    var w = Math.max(64, Math.floor(bgSize.x * 0.5));
    var h = Math.max(64, Math.floor(bgSize.y * 0.5));
    if (bgTarget.width !== w || bgTarget.height !== h) bgTarget.setSize(w, h);
    AF.refr.res.value.set(bgSize.x, bgSize.y);
  }

  /* ------------------------------------------------------------- lights */
  var key = new THREE.DirectionalLight(0xfff5ea, 2.30);
  key.position.set(62, 98, 68);
  key.target.position.set(-4, 20, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = -78;
  key.shadow.camera.right = 62;
  key.shadow.camera.top = 60;
  key.shadow.camera.bottom = -34;
  key.shadow.camera.near = 30;
  key.shadow.camera.far = 280;
  key.shadow.bias = -0.0009;
  key.shadow.normalBias = 0.035;
  key.shadow.radius = 2.2;
  scene.add(key, key.target);

  var fill = new THREE.DirectionalLight(0xd8e6ff, 0.26);
  fill.position.set(-74, 48, 42);
  scene.add(fill);

  var rim = new THREE.DirectionalLight(0xcfe0ff, 1.15);
  rim.position.set(-10, 40, -86);
  scene.add(rim);

  /* ------------------------------------------------------------ picking */
  var pickList = [];
  function addProxy(parent, geo, x, y, z, id, penalty) {
    var m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ visible: false }));
    m.position.set(x, y, z);
    m.userData.pick = id;
    m.userData.penalty = penalty || 0;
    parent.add(m);
    pickList.push(m);
    return m;
  }

  /* ---------------------------------------------------- 火柴盒 + 火柴 */
  var MATCHBOX = { x: -2.0, z: 30.0 };
  var matchbox = new THREE.Group();
  (function () {
    var box = new THREE.Mesh(AF.roundedBoxGeo(3.6, 2.3, 1.1 - AF.BEVEL, 0.12), M.wood);
    box.castShadow = true; box.receiveShadow = true;
    matchbox.add(box);
    // 侧面的磷面：火柴在它上面划一下就着
    var phos = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.05, 0.95),
      new THREE.MeshStandardMaterial({ color: AF.lin(0x4a2f24), roughness: 0.95, metalness: 0 }));
    phos.position.set(0, 1.13, 0.5);
    matchbox.add(phos);
  })();
  matchbox.position.set(MATCHBOX.x, 0, MATCHBOX.z);
  lab.root.add(matchbox);

  var matchProp = (function () {
    var g = new THREE.Group();
    var stick = new THREE.Mesh(
      new THREE.CylinderGeometry(0.10, 0.10, 3.4, 8),
      new THREE.MeshStandardMaterial({ color: AF.lin(0xc8a56e), roughness: 0.85, metalness: 0 }));
    stick.position.y = 1.7;
    g.add(stick);
    var head = new THREE.Mesh(
      new THREE.SphereGeometry(0.26, 12, 10),
      new THREE.MeshStandardMaterial({ color: AF.lin(0x3b211c), roughness: 0.55, metalness: 0 }));
    head.position.y = 3.5;
    g.add(head);
    g.traverse(function (o) { if (o.isMesh) o.renderOrder = 71; });
    return g;
  })();

  var matchObj = matchProp.clone(true);
  var matchHome = new THREE.Vector3(MATCHBOX.x - 1.7, 1.22, MATCHBOX.z - 0.45);
  var matchHomeRot = { x: 0, y: 0, z: -Math.PI / 2 };
  matchObj.position.copy(matchHome);
  matchObj.rotation.set(matchHomeRot.x, matchHomeRot.y, matchHomeRot.z);
  lab.root.add(matchObj);

  var matchFlame = AF.makeFlame(1.7, 0.34, {
    ramp: [0xfff6c8, 0xffe066, 0xffc21a, 0xff9a0a], opacity: 0.72
  });
  matchFlame.position.y = 3.62;
  matchFlame.visible = false;
  matchFlame.renderOrder = 72;
  matchObj.add(matchFlame);

  /* ---------------------------------------------------------- 拾取代理 */
  // 铁架台
  addProxy(lab.stand, new THREE.CylinderGeometry(1.1, 1.1, 42, 10), G.standRodX, 22.0, 0, "stand", 4);
  addProxy(lab.stand, new THREE.BoxGeometry(G.baseW, 2.2, G.baseD), G.baseCX, 1.1, 0, "stand", 6);
  addProxy(lab.stand, new THREE.CylinderGeometry(5.6, 5.6, 0.9, 20), G.standX, H.ringY, 0, "stand", 7);
  addProxy(lab.stand, new THREE.BoxGeometry(11.5, 2.0, 2.0), (G.standRodX + G.standX) / 2, H.ringY, 0, "stand", 5);

  addProxy(lab.gauze, new THREE.BoxGeometry(12.6, 0.4, 12.6), 0, 0.1, 0, "gauze", 5);
  addProxy(lab.lamp, new THREE.CylinderGeometry(3.8, 3.8, 9.2, 16), 0, 4.6, 0, "lamp", 5);
  addProxy(lab.lampCap, new THREE.CylinderGeometry(1.8, 1.8, 2.2, 12), 0, 1.0, 0, "lampcap", 3);
  addProxy(lab.prep, new THREE.CylinderGeometry(3.1, 3.1, 7.2, 16), 0, 3.6, 0, "prep", 6);
  [lab.nacl, lab.cuso4, lab.water].forEach(function (o) {
    addProxy(o, new THREE.CylinderGeometry(3.1, 3.1, 7.2, 16), 0, 3.6, 0, o.userData.pick, 6);
  });
  // 试剂瓶（组已放大 1.25，代理用局部坐标）
  addProxy(lab.dw, new THREE.CylinderGeometry(2.3, 2.3, 11.4, 14), 0, 5.7, 0, "dw", 5);
  addProxy(lab.fecl3, new THREE.CylinderGeometry(2.3, 2.3, 11.4, 14), 0, 5.7, 0, "fecl3", 5);
  addProxy(lab.dropper, new THREE.CylinderGeometry(0.9, 0.9, 17.1, 10), 0, 8.55, 0, "dropper", 2);
  addProxy(lab.rod, new THREE.CylinderGeometry(0.6, 0.6, 20, 10), 0, 10, 0, "rod", 2);
  addProxy(lab.laser, new THREE.CylinderGeometry(0.9, 0.9, 13.2, 12), 0, 6.6, 0, "laser", 2);
  addProxy(matchObj, new THREE.BoxGeometry(0.9, 4.3, 0.9), 0, 1.9, 0, "match", 0);
  addProxy(matchbox, new THREE.BoxGeometry(3.8, 1.4, 2.5), 0, 0.6, 0, "matchbox", 6);

  var raycaster = new THREE.Raycaster();
  var ndc = new THREE.Vector2();
  var _plane = new THREE.Plane();
  var _ghit = new THREE.Vector3();
  var _up = new THREE.Vector3(0, 1, 0);

  function groundPoint(cx, cy, y) {
    ndc.x = (cx / window.innerWidth) * 2 - 1;
    ndc.y = -(cy / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    _plane.set(_up, -y);
    if (raycaster.ray.intersectPlane(_plane, _ghit)) return _ghit;
    _ghit.set(0, y, 0);
    return _ghit;
  }

  function pickFrom(clientX, clientY, filter) {
    ndc.x = (clientX / window.innerWidth) * 2 - 1;
    ndc.y = -(clientY / window.innerHeight) * 2 + 1;
    // 代理体的世界矩阵只有渲染器每帧才会刷新。器材在两帧之间动了（回位动画、
    // 正在被拖动）时，射线会打在旧位置上，真实指针事件就抓不起它 —— 先刷新再射。
    camera.updateMatrixWorld();
    for (var j = 0; j < pickList.length; j++) pickList[j].updateWorldMatrix(true, false);
    raycaster.setFromCamera(ndc, camera);
    var hits = raycaster.intersectObjects(pickList, false);
    var best = null, bestScore = Infinity;
    for (var i = 0; i < hits.length; i++) {
      var o = hits[i].object;
      if (o.userData.off) continue;
      if (filter && !filter(o.userData.pick)) continue;
      var sc = hits[i].distance + (o.userData.penalty || 0);
      if (sc < bestScore) { bestScore = sc; best = o.userData.pick; }
    }
    return best;
  }

  function pick(clientX, clientY) { return pickFrom(clientX, clientY, null); }

  function manualOK(pid) {
    var d = AF.Manual && AF.Manual.get(pid);
    return !!(d && (!d.enabled || d.enabled()));
  }

  // 决定"这一下按住的是谁"。手动器材常常被别的代理体压在后面：灯帽坐在灯身上，
  // 火柴搁在火柴盒旁。最前面那件不能操作时，往后找一件能拖的手动器材。
  function pickAct(clientX, clientY) {
    var id = pick(clientX, clientY);
    if (id && manualOK(id)) return id;
    if (id && DRAGGABLE[id]) {
      var ap = AF.Assembly.get(id);
      if (ap && !ap.placed) return id;          // 还没装到位的零件：优先拖它
    }
    var mid = pickFrom(clientX, clientY, manualOK);
    return mid || id;
  }

  var NAME = {
    stand: "铁架台", gauze: "石棉网", lamp: "酒精灯", lampcap: "酒精灯帽",
    prep: "100 mL 小烧杯（Fe(OH)₃ 胶体）", nacl: "烧杯（NaCl 溶液）",
    cuso4: "烧杯（CuSO₄ 溶液）", water: "烧杯（蒸馏水）",
    dw: "蒸馏水", fecl3: "饱和 FeCl₃ 溶液", dropper: "胶头滴管",
    rod: "玻璃棒", laser: "激光笔", match: "火柴", matchbox: "火柴盒"
  };
  var INFO_OF = {};

  /* -------------------------------------------------------------- labels */
  // 标注 = 贴在器材上的锚点 + 引线 + 文字。文字位置每帧由 placeLabels() 自动挑：
  // 不压任何器材、不压别的标注、不钻到两栏底下 —— 镜头怎么动都不会打架。
  // obj + loc：锚点写在器材的局部坐标里，器材平移 / 旋转（滴管竖起来、烧杯端下来）
  // 标注都跟着走；a：不会动的器材直接写世界坐标。
  var LABELS = [
    { id: "stand",    text: "铁架台",                        a: [G.standRodX + 1.1, 26.0, 0] },
    { id: "gauze",    text: "石棉网",                        a: [G.standX + 6.3, H.ringY + 0.1, 6.3] },
    { id: "prep",     text: "小烧杯", sub: "100 mL",          obj: "prep",    loc: [3.2, 5.6, 0] },
    { id: "lampcap",  text: "灯帽",                          obj: "lampcap", loc: [1.5, 0.9, 0] },
    { id: "lamp",     text: "酒精灯",                        a: [G.standX - 3.4, 4.6, 0] },
    { id: "dw",       text: "蒸馏水", sub: "试剂",            obj: "dw",      loc: [-2.72, 4.0, 1.2] },
    { id: "fecl3",    text: "饱和 FeCl₃ 溶液",               obj: "fecl3",   loc: [2.72, 4.0, 1.2] },
    { id: "nacl",     text: "NaCl 溶液",                     a: [G.rowX[1], 7.2, 0] },
    { id: "cuso4",    text: "CuSO₄ 溶液",                    a: [G.rowX[2], 7.2, 0] },
    { id: "water",    text: "蒸馏水",                        a: [G.rowX[3], 7.2, 0] },
    { id: "dropper",  text: "胶头滴管",                      obj: "dropper", loc: [0, 9.0, 0.36] },
    { id: "rod",      text: "玻璃棒",                        obj: "rod",     loc: [0, 10, 0.30] },
    { id: "laser",    text: "激光笔",                        obj: "laser",   loc: [0, 6.5, 0.65] },
    { id: "matchbox", text: "火柴",                          a: [MATCHBOX.x + 1.9, 1.2, MATCHBOX.z] }
  ];
  var LABEL_BIND = {
    prep: lab.prep, lampcap: lab.lampCap, dw: lab.dw, fecl3: lab.fecl3,
    dropper: lab.dropper, rod: lab.rod, laser: lab.laser
  };
  var labelBox = $("labels");
  var labelEls = LABELS.map(function (L) {
    var d = document.createElement("div");
    d.className = "lab";
    d.innerHTML = "<i></i><b></b><span>" + L.text +
      (L.sub ? "<em>" + L.sub + "</em>" : "") + "</span>";
    labelBox.appendChild(d);
    L.w = 0; L.h = 0; L.ox = 0; L.oy = -26;
    L.b = d.querySelector("b");
    L.sp = d.querySelector("span");
    L.em = d.querySelector("em");
    return d;
  });
  var _v = new THREE.Vector3();
  var _v2 = new THREE.Vector3();
  var VW = 1, VH = 1;

  var LABEL_BLOCK = [];
  // 文字不许压到的界面块。DOMRect 没有 x0/x1/y0/y1，这里补齐，
  // 否则 overlapArea() 永远算出 0，placeLabels() 里那条惩罚就是死代码。
  var BLOCK_IDS = ["rail-right", "rail-left", "actions", "info", "brand",
                   "topbar", "phase", "hint", "demo-bar", "demo-cap"];
  function measureBlocks() {
    LABEL_BLOCK = [];
    for (var i = 0; i < BLOCK_IDS.length; i++) {
      var e = document.getElementById(BLOCK_IDS[i]);
      if (!e) continue;
      var cs = getComputedStyle(e);
      if (cs.display === "none" || cs.visibility === "hidden" || +cs.opacity < 0.05) continue;
      var r = e.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      LABEL_BLOCK.push({ x0: r.left, y0: r.top, x1: r.right, y1: r.bottom,
                         left: r.left, right: r.right, top: r.top, bottom: r.bottom });
    }
  }

  /* 标注排布：候选位置是一个同心环，代价 = 压别的标注 + 压器材 + 压两栏 + 引线长度 */
  var LBL_RING = [];
  [22, 34, 48, 64, 82, 104, 128].forEach(function (R) {
    for (var k = 0; k < 16; k++) {
      var ang = k * Math.PI / 8;
      LBL_RING.push([Math.cos(ang) * R, Math.sin(ang) * R]);
    }
  });

  var LBL_OBJS = ["gauze", "lamp", "lampCap", "prep", "nacl", "cuso4", "water",
                  "dw", "fecl3", "dropper", "rod", "laser"]
    .map(function (k) { return lab[k]; }).filter(Boolean);

  function projectRect(o) {
    var bb = new THREE.Box3().setFromObject(o);
    if (!isFinite(bb.min.x) || !isFinite(bb.max.x)) return null;
    var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (var i = 0; i < 8; i++) {
      _v.set(i & 1 ? bb.max.x : bb.min.x, i & 2 ? bb.max.y : bb.min.y,
             i & 4 ? bb.max.z : bb.min.z).project(camera);
      if (_v.z > 1) return null;
      var sx = (_v.x * 0.5 + 0.5) * VW, sy = (-_v.y * 0.5 + 0.5) * VH;
      if (sx < x0) x0 = sx; if (sx > x1) x1 = sx;
      if (sy < y0) y0 = sy; if (sy > y1) y1 = sy;
    }
    return { x0: x0, y0: y0, x1: x1, y1: y1 };
  }

  // 铁架台按部件算：整只算会把立杆和底座之间那块空地也判成"被压"
  function labelObstacles() {
    var out = [], i, r;
    lab.stand.traverse(function (c) {
      if (c.isMesh && c.userData.auditPart) { r = projectRect(c); if (r) out.push(r); }
    });
    for (i = 0; i < LBL_OBJS.length; i++) { r = projectRect(LBL_OBJS[i]); if (r) out.push(r); }
    r = projectRect(matchbox); if (r) out.push(r);
    return out;
  }

  function overlapArea(a, b) {
    var w = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
    if (w <= 0) return 0;
    var h = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
    return h > 0 ? w * h : 0;
  }

  function rectOf(an, sz, ox, oy) {
    return { x0: an.x + ox - sz.w / 2, y0: an.y + oy - sz.h / 2,
             x1: an.x + ox + sz.w / 2, y1: an.y + oy + sz.h / 2 };
  }

  function placeLabels(anchors, sizes, obs) {
    var n = LABELS.length, i, j, k, q, b, c, best, bestC, rc, ox, oy;
    var rects = [];
    for (i = 0; i < n; i++) {
      rects.push(anchors[i] ? rectOf(anchors[i], sizes[i], LABELS[i].ox, LABELS[i].oy) : null);
    }
    for (var pass = 0; pass < 3; pass++) {
      for (i = 0; i < n; i++) {
        if (!anchors[i]) continue;
        best = null; bestC = Infinity;
        for (k = 0; k < LBL_RING.length; k++) {
          ox = LBL_RING[k][0]; oy = LBL_RING[k][1];
          rc = rectOf(anchors[i], sizes[i], ox, oy);
          c = Math.hypot(ox, oy) * 0.55;                          // 引线越短越好
          c += Math.hypot(ox - LABELS[i].ox, oy - LABELS[i].oy) * 0.35;   // 稳定：别乱跳
          for (j = 0; j < n; j++) if (j !== i && rects[j]) c += overlapArea(rc, rects[j]) * 4;
          for (q = 0; q < obs.length; q++) c += overlapArea(rc, obs[q]) * 1.6;
          for (b = 0; b < LABEL_BLOCK.length; b++) c += overlapArea(rc, LABEL_BLOCK[b]) * 6;
          // 出画的候选位置基本不可用：宁可引线长一点，也要留在画面内
          if (rc.x0 < 0 || rc.y0 < 0 || rc.x1 > VW || rc.y1 > VH) c += 4000;
          if (c < bestC) { bestC = c; best = [ox, oy]; }
        }
        if (best) {
          LABELS[i].ox = best[0]; LABELS[i].oy = best[1];
          rects[i] = rectOf(anchors[i], sizes[i], best[0], best[1]);
        }
      }
    }
  }

  var _lblTick = 0;
  function updateLabels() {
    // 字幕每镜都换、两栏在收放，1 秒量一次太慢：演示时每帧量，平时每 4 帧量
    if ((AF.Demo && AF.Demo.active) || (_lblTick++ % 4) === 0) measureBlocks();
    var w = window.innerWidth, h = window.innerHeight;
    VW = w; VH = h;
    var anchors = [], sizes = [], i, b, L, el, lo, pr, bb;
    for (i = 0; i < LABELS.length; i++) {
      L = LABELS[i]; el = labelEls[i];
      lo = L.obj ? LABEL_BIND[L.obj] : null;
      if (lo) {                                  // 局部锚点：平移、旋转都跟得住
        lo.updateWorldMatrix(true, false);
        _v2.set(L.loc[0], L.loc[1], L.loc[2]).applyMatrix4(lo.matrixWorld);
      } else {
        _v2.set(L.a[0], L.a[1], L.a[2]);
      }
      pr = AF.Assembly && AF.Assembly.get(L.id);
      if (pr && !pr.placed && pr.obj) {           // 还在台面上：标在零件顶上
        bb = new THREE.Box3().setFromObject(pr.obj);
        bb.getCenter(_v2);
        _v2.y = bb.max.y;
      }
      _v.copy(_v2).project(camera);
      if (_v.z > 1) { anchors.push(null); sizes.push(null); el.style.display = "none"; continue; }
      var ax = (_v.x * 0.5 + 0.5) * w, ay = (-_v.y * 0.5 + 0.5) * h;
      // 锚点已经出画：文字会被排布器挤回画面里，引线却指向画外，
      // 变成一条没有着落的横线。不如不画。
      if (ax < 0 || ax > w || ay < 0 || ay > h) {
        anchors.push(null); sizes.push(null); el.style.display = "none"; continue;
      }
      anchors.push({ x: ax, y: ay });
      // 小烧杯里装的是什么，标注要跟着说：还没做出来之前不能写"胶体"
      if (L.id === "prep" && L.em) {
        var sub = sim.floc > 0.5 ? "已聚沉" : (sim.colloid >= 0.95 ? "Fe(OH)₃ 胶体" : "100 mL");
        if (sub !== L.subText) { L.subText = sub; L.em.textContent = sub; L.w = 0; }
      }
      if (!L.w) { L.w = L.sp.offsetWidth || 60; L.h = L.sp.offsetHeight || 14; }
      sizes.push({ w: L.w, h: L.h });
    }

    placeLabels(anchors, sizes, labelObstacles());

    for (i = 0; i < LABELS.length; i++) {
      if (!anchors[i]) continue;
      L = LABELS[i]; el = labelEls[i];
      var cx = anchors[i].x + L.ox, cy = anchors[i].y + L.oy;
      var hw = sizes[i].w / 2, hh = sizes[i].h / 2;
      // 器材本身被两栏盖住，或者文字怎么摆都要压到两栏上：就不画，
      // 画一半被面板切掉比不画更糟。
      var rc = { x0: cx - hw, y0: cy - hh, x1: cx + hw, y1: cy + hh };
      var bad = false;
      for (b = 0; b < LABEL_BLOCK.length; b++) {
        var R = LABEL_BLOCK[b];
        if (overlapArea(rc, R) > 0 ||
            (anchors[i].x > R.left && anchors[i].x < R.right &&
             anchors[i].y > R.top && anchors[i].y < R.bottom)) { bad = true; break; }
      }
      if (bad) { el.style.display = "none"; continue; }
      if (rc.x0 < 0 || rc.y0 < 0 || rc.x1 > w || rc.y1 > h) { el.style.display = "none"; continue; }
      // 引线：从锚点连到文字框最近的边上
      var dx = anchors[i].x - cx, dy = anchors[i].y - cy;
      var t = 1;
      if (Math.abs(dx) > 1e-6) t = Math.min(t, hw / Math.abs(dx));
      if (Math.abs(dy) > 1e-6) t = Math.min(t, hh / Math.abs(dy));
      var ex = cx + dx * t, ey = cy + dy * t;
      var len = Math.hypot(ex - anchors[i].x, ey - anchors[i].y);
      el.style.display = "";
      el.style.left = anchors[i].x.toFixed(1) + "px";
      el.style.top = anchors[i].y.toFixed(1) + "px";
      L.b.style.width = len.toFixed(1) + "px";
      L.b.style.transform = "rotate(" +
        Math.atan2(ey - anchors[i].y, ex - anchors[i].x).toFixed(4) + "rad)";
      L.sp.style.left = L.ox.toFixed(1) + "px";
      L.sp.style.top = L.oy.toFixed(1) + "px";
    }
  }

  /* -------------------------------------------------------------- camera */
  var VIEWS = {
    overview: { az: 0, pol: 1.18, dist: 138, tx: -12, ty: 21, tz: -2 },
    parts:    { az: 0, pol: 1.12, dist: 150, tx: -14, ty: 14, tz: 10 },
    stand:    { az: 0.10, pol: 1.30, dist: 76, tx: -63, ty: 14, tz: 0 },
    prep:     { az: 0.10, pol: 1.32, dist: 42, tx: -61, ty: 17.6, tz: 0 },
    row:      { az: 0, pol: 1.30, dist: 136, tx: 16, ty: 5, tz: 0 },
    colloid:  { az: 0, pol: 1.32, dist: 34, tx: -20, ty: 3, tz: 0 }
  };
  var cam = { az: 0, pol: 1.18, dist: 138, tx: -12, ty: 21, tz: -2 };
  var goal = { az: 0, pol: 1.18, dist: 138, tx: -12, ty: 21, tz: -2 };

  // 视角记忆：拖到自己想要的角度，下次打开保持不变（只在装置已搭好时用）
  var CAM_KEY = "af-cam-feoh3";
  try {
    var _saved = JSON.parse(localStorage.getItem(CAM_KEY) || "null");
    if (_saved && (!AF.Assembly || AF.Assembly.isComplete())) {
      Object.keys(_saved).forEach(function (k) {
        if (k in goal && typeof _saved[k] === "number" && isFinite(_saved[k])) {
          goal[k] = _saved[k]; cam[k] = _saved[k];
        }
      });
    }
  } catch (e) {}

  function saveCam() {
    try {
      localStorage.setItem(CAM_KEY, JSON.stringify({
        az: goal.az, pol: goal.pol, dist: goal.dist,
        tx: goal.tx, ty: goal.ty, tz: goal.tz
      }));
    } catch (e) {}
  }

  function applyCamera() {
    var sp = Math.sin(cam.pol), cp = Math.cos(cam.pol);
    var d = cam.dist * (AF.Layout ? AF.Layout.k : 1);
    camera.position.set(
      cam.tx + d * sp * Math.sin(cam.az),
      cam.ty + d * cp,
      cam.tz + d * sp * Math.cos(cam.az)
    );
    camera.lookAt(cam.tx, cam.ty, cam.tz);
  }

  function stepCamera(dt) {
    var k = 1 - Math.exp(-9 * dt);
    cam.az += (goal.az - cam.az) * k;
    cam.pol += (goal.pol - cam.pol) * k;
    cam.dist += (goal.dist - cam.dist) * k;
    cam.tx += (goal.tx - cam.tx) * k;
    cam.ty += (goal.ty - cam.ty) * k;
    cam.tz += (goal.tz - cam.tz) * k;
    if (AF.Layout) AF.Layout.step(dt);
    applyCamera();
  }

  function jumpTo(v) {
    cam.az = v.az; cam.pol = v.pol; cam.dist = v.dist;
    cam.tx = v.tx; cam.ty = v.ty; cam.tz = v.tz;
    goal.az = v.az; goal.pol = v.pol; goal.dist = v.dist;
    goal.tx = v.tx; goal.ty = v.ty; goal.tz = v.tz;
    applyCamera();
  }

  /* ------------------------------------------------------------ controls */
  // 只有还没装到位的零件可以拖
  var DRAGGABLE = {};
  if (AF.Assembly) {
    AF.Assembly.parts.forEach(function (p) {
      DRAGGABLE[p.id] = p.obj;
      p.obj.userData.radius = p.obj.userData.radius || 4;
    });
  }

  var pointers = {};
  var drag = { active: false, mode: "", x: 0, y: 0, moved: 0, t: 0, id: null, obj: null, planeY: 0, off: new THREE.Vector3() };
  var pinch = { dist: 0 };
  var hoverId = null, hoverX = 0, hoverY = 0, hoverDirty = false;

  function pointerCount() { return Object.keys(pointers).length; }

  canvas.addEventListener("pointerdown", function (e) {
    if (AF.Demo && AF.Demo.active) { AF.Demo.togglePause(); return; }
    if (AF.Sound && !AF.Sound.ready) AF.Sound.init();
    pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
    canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId);
    if (pointerCount() === 2) {
      var ks = Object.keys(pointers);
      var a = pointers[ks[0]], b = pointers[ks[1]];
      pinch.dist = Math.hypot(a.x - b.x, a.y - b.y);
      drag.active = false;
      return;
    }
    if (pointerCount() > 2) return;
    drag.active = true;
    drag.id = e.pointerId;
    drag.x = e.clientX; drag.y = e.clientY;
    drag.moved = 0;
    drag.t = performance.now();
    var moveObj = null, manual = false;
    if (e.button === 0 && !e.shiftKey && !seq) {
      var hid = pickAct(e.clientX, e.clientY);
      if (hid && AF.Manual && AF.Manual.get(hid) && AF.Manual.grab(hid, e.clientX, e.clientY)) {
        manual = true;
      } else if (hid && DRAGGABLE[hid]) {
        var ap = AF.Assembly.get(hid);
        if (ap && !ap.placed) moveObj = DRAGGABLE[hid];
      }
    }
    if (manual) {
      drag.mode = "manual";
      drag.obj = null;
    } else if (moveObj) {
      drag.mode = "move";
      drag.obj = moveObj;
      drag.planeY = moveObj.position.y;
      var gp = groundPoint(e.clientX, e.clientY, drag.planeY);
      drag.off.set(gp.x - moveObj.position.x, 0, gp.z - moveObj.position.z);
      HAND.part(moveObj);
      if (AF.Sound) AF.Sound.clink(0.08);
    } else {
      drag.obj = null;
      drag.mode = (e.button === 2 || e.shiftKey) ? "pan" : "orbit";
    }
    canvas.classList.add("grabbing");
  });

  canvas.addEventListener("pointermove", function (e) {
    if (pointers[e.pointerId]) { pointers[e.pointerId].x = e.clientX; pointers[e.pointerId].y = e.clientY; }

    if (pointerCount() === 2) {
      var ks = Object.keys(pointers);
      var a = pointers[ks[0]], b = pointers[ks[1]];
      var d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch.dist > 0) goal.dist = AF.clamp(goal.dist * (pinch.dist / d), 44, 240);
      pinch.dist = d;
      return;
    }

    if (drag.active && e.pointerId === drag.id && drag.mode === "manual") {
      AF.Manual.move(e.clientX, e.clientY);
      drag.moved += Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y);
      drag.x = e.clientX; drag.y = e.clientY;
      return;
    }

    if (drag.active && e.pointerId === drag.id && drag.mode === "move" && drag.obj) {
      var mp = groundPoint(e.clientX, e.clientY, drag.planeY);
      drag.obj.position.x = AF.clamp(mp.x - drag.off.x, -78, 78);
      drag.obj.position.z = AF.clamp(mp.z - drag.off.z, -44, 34);
      drag.moved += 2;
      return;
    }

    if (drag.active && e.pointerId === drag.id) {
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.moved += Math.abs(dx) + Math.abs(dy);
      drag.x = e.clientX; drag.y = e.clientY;
      if (drag.mode === "orbit") {
        goal.az -= dx * 0.0055;
        goal.pol = AF.clamp(goal.pol - dy * 0.0042, 0.70, 1.62);
      } else {
        var s = goal.dist * 0.0016;
        var right = new THREE.Vector3().setFromMatrixColumn(camera.matrix, 0);
        var up = new THREE.Vector3().setFromMatrixColumn(camera.matrix, 1);
        goal.tx -= (right.x * dx + up.x * dy) * s;
        goal.ty -= (right.y * dx + up.y * dy) * s;
        goal.tz -= (right.z * dx + up.z * dy) * s;
        goal.tx = AF.clamp(goal.tx, -60, 60);
        goal.ty = AF.clamp(goal.ty, 2, 50);
        goal.tz = AF.clamp(goal.tz, -22, 22);
      }
      return;
    }

    hoverX = e.clientX; hoverY = e.clientY; hoverDirty = true;
  });

  function endPointer(e) {
    if (drag.mode === "orbit" || drag.mode === "pan") saveCam();
    var wasClick = drag.active && e.pointerId === drag.id &&
      drag.moved < 7 && performance.now() - drag.t < 520;
    delete pointers[e.pointerId];
    if (pointerCount() < 2) pinch.dist = 0;
    if (e.pointerId === drag.id) {
      if (drag.mode === "manual") AF.Manual.release();
      if (drag.mode === "move") HAND.off();
      if (drag.mode === "move" && drag.obj && drag.obj.userData.asm && AF.Assembly) {
        var res = AF.Assembly.drop(drag.obj.userData.asm);
        if (AF.toast) {
          if (res === "need:gauze") AF.toast("先把石棉网放到铁圈上");
          else if (res === "far") AF.toast("再靠近一点，靠近目标位置会自动吸附");
          else if (res === "removed") AF.toast("已拆下");
        }
        if (AF.Modes) AF.Modes.record("place", res === "ok");
      }
      drag.active = false; drag.id = null; drag.obj = null;
    }
    canvas.classList.remove("grabbing");
    if (wasClick) onClick(e.clientX, e.clientY);
  }
  canvas.addEventListener("pointerup", endPointer);
  canvas.addEventListener("pointercancel", endPointer);
  canvas.addEventListener("pointerleave", function (e) {
    delete pointers[e.pointerId];
    if (Object.keys(pointers).length === 0) {
      if (drag.mode === "manual") AF.Manual.release();
      drag.active = false; drag.id = null; drag.obj = null; pinch.dist = 0;
    }
    hoverId = null; hoverDirty = false;
    canvas.classList.remove("pointing");
    AF.UI.tag(0, 0, null);
  });
  canvas.addEventListener("contextmenu", function (e) { e.preventDefault(); });
  canvas.addEventListener("wheel", function (e) {
    e.preventDefault();
    goal.dist = AF.clamp(goal.dist * (1 + e.deltaY * 0.0011), 44, 240);
  }, { passive: false });
  canvas.addEventListener("pointermove", function () {
    if (!drag.active) canvas.classList.add("pointing");
  });

  /* ---------------------------------------------------------- interaction */
  // 手动操作：单击不再触发任何动作，实验动作只能靠拖动器材完成。
  function onClick(x, y) {
    var id = pickAct(x, y);
    if (!id) return;
    var d = AF.Manual && AF.Manual.get(id);
    if (!d) return;
    if (!d.enabled || d.enabled()) say("按住「" + (NAME[id] || id) + "」并拖动来操作");
    else say((d.why && d.why()) || "现在还不能动它");
  }

  function onDblClick(x, y) {
    var id = pick(x, y);
    if (!id) return;
    AF.UI.showInfo(INFO_OF[id] || id);
  }
  canvas.addEventListener("dblclick", function (e) { onDblClick(e.clientX, e.clientY); });

  /* ------------------------------------------------------------ 工具 */
  function seg(t, a, b) {
    var k = AF.clamp((t - a) / (b - a), 0, 1);
    return k * k * (3 - 2 * k);
  }
  function P(x, y, z) { return new THREE.Vector3(x, y, z); }
  function say(t) { if (AF.toast) AF.toast(t); }
  function asmOK() { return !AF.Assembly || AF.Assembly.isComplete(); }
  // 探索模式：做错也照做，后果由仿真算出来，不拦、不提示对错。
  function free() { return !AF.Modes || AF.Modes.getMode() === "explore"; }

  var seq = null, lampSeq = null;
  var capFree = false, capOnLamp = true, capFromLamp = false;
  var capWant = 0, capK = 0;
  var matchLit = false, mPour = null;
  var handOnLaser = false;
  var guardMemo = {};
  var ckpt = null, ckpts = {}, demoStep = null;

  function canGrab() { return asmOK() && !seq && !lampSeq; }

  // 一次拖动里同一个动作只问一次守卫：否则手在目标区里晃一下就会刷出一串错误
  function tryGuard(key) {
    if (guardMemo[key] === undefined) guardMemo[key] = !AF.Modes || AF.Modes.guard(key);
    return guardMemo[key];
  }

  function partHome(id) {
    var p = AF.Assembly && AF.Assembly.get(id);
    return p ? { pos: p.pos, rot: p.rot } : null;
  }

  // 手动器材的"原位"。零件还没装到装置上时（初始状态选"空台面"），
  // 原位就是它在台面前沿的摆放位，不能把它拽回装置里。
  function restOf(id, placedPos, placedRot) {
    var p = AF.Assembly && AF.Assembly.get(id);
    if (p && !p.placed) {
      var o = p.obj;
      return { pos: o.position, rot: { x: o.rotation.x, y: o.rotation.y, z: o.rotation.z } };
    }
    return { pos: placedPos, rot: placedRot };
  }

  /* ------------------------------------------------------------------ 手 */
  // 激光笔是横着握的：小臂要从笔尾那一侧（左后方）伸过来，
  // 从右后方伸的话小臂会横在笔尖前面，把光路挡住。
  var LASER_FORE = new THREE.Vector3(-0.7, 0, 0.71);
  var HAND = {
    on: function () { return !!(AF.Hand && AF.app.useHand && AF.Hand.isReady()); },
    // 通用：抓住一件立着的器材（手心贴器材右侧，小臂从右前方伸过来）
    part: function (obj, hold, fore) {
      if (!HAND.on()) return;
      obj.updateMatrixWorld(true);
      var inv = new THREE.Matrix4().copy(obj.matrixWorld).invert();
      var c = new THREE.Box3().setFromObject(obj).getCenter(new THREE.Vector3()).applyMatrix4(inv);
      AF.Hand.grip({
        obj: obj, center: c,
        axis: new THREE.Vector3(0, -1, 0),
        side: new THREE.Vector3(1, 0, 0).transformDirection(inv),
        forearm: fore || new THREE.Vector3(0.7, 0, 0.71),
        radius: obj.userData.radius || 2.2,
        profile: "wrap",
        hold: hold === undefined ? 1e9 : hold
      });
    },
    // 握试剂瓶：拇指在瓶口一侧，四指从下面兜上来
    bottle: function (b) {
      if (!HAND.on()) return;
      AF.Hand.grip({
        obj: b, center: new THREE.Vector3(0, 3.9, 0),
        axis: new THREE.Vector3(0, -1, 0),
        forearm: new THREE.Vector3(0.7, 0, 0.71),
        radius: 2.81, profile: "wrap", hold: 1e9
      });
    },
    // 捏灯帽
    cap: function () {
      if (!HAND.on()) return;
      AF.Hand.grip({
        obj: lab.lampCap, center: new THREE.Vector3(0, 0.95, 0),
        axis: new THREE.Vector3(0, -1, 0),
        side: new THREE.Vector3(1, 0, 0),
        forearm: new THREE.Vector3(0.7, 0, 0.71),
        radius: 1.62, profile: "wrap", hold: 1e9
      });
    },
    // 划火柴点灯芯
    match: function () {
      if (!HAND.on()) return;
      AF.Hand.grip({
        obj: lab.lamp, center: new THREE.Vector3(0, AF.LAMP_WICK_Y + 0.45, 0),
        axis: new THREE.Vector3(0, 1, 0),
        forearm: new THREE.Vector3(0.9, 0.12, 0.42),
        profile: "pinch",
        prop: matchProp, reach: new THREE.Vector3(0, 3.5, 0),
        hold: 0.9
      });
    },
    off: function () { if (AF.Hand && AF.Hand.release) AF.Hand.release(); }
  };

  /* -------------------------------------------------- 试剂瓶的磨口塞 */
  // 取用时把瓶塞取下来放在台面上（倒放在瓶前），用完再塞回去
  var REAGENT = {};
  ["dw", "fecl3"].forEach(function (k) {
    var b = lab[k];
    var st = b.userData.glassStopper;
    var prof = b.userData.stopProf;
    var rest = new THREE.Mesh(st.geometry.clone(), st.material);
    rest.geometry.translate(0, -prof[0][1], 0);
    rest.scale.setScalar(1.25);
    rest.castShadow = true;
    rest.visible = false;
    rest.renderOrder = 31;
    lab.root.add(rest);
    var rmax = 0;
    prof.forEach(function (p) { if (p[0] > rmax) rmax = p[0]; });
    var h = partHome(k) || { pos: b.position.clone(), rot: b.rotation.clone() };
    REAGENT[k] = {
      id: k, bottle: b, stopper: st, rest: rest,
      home: h.pos, homeRot: h.rot,
      stStart: new THREE.Vector3(h.pos.x, prof[0][1] * 1.25, h.pos.z),
      stRest: new THREE.Vector3(h.pos.x, rmax * 1.25, h.pos.z + 4.2)
    };
  });

  function setStopper(R, ks) {
    R.rest.visible = ks > 0.001;
    R.stopper.visible = ks <= 0.001;
    R.rest.position.lerpVectors(R.stStart, R.stRest, ks);
    R.rest.position.y += Math.sin(Math.PI * ks) * 3.2;
    R.rest.rotation.z = (Math.PI / 2) * ks;
  }

  /* ------------------------------------------------------------ 关键位置 */
  var prepStand = (partHome("prep") || { pos: lab.prep.position.clone() }).pos;
  var prepBench = P(G.rowX[0], 0, G.rowZ);
  var capOff = lab.lampCap.position.clone();
  var capOn = new THREE.Vector3();
  function syncCapOn() {
    var p = AF.Assembly && AF.Assembly.get("lamp");
    var lp = p ? p.obj.position : lab.lamp.position;
    // 灯帽内径比灯口外径小，盖不进去，只能架在灯口上
    capOn.set(lp.x, lp.y + 7.36, lp.z);
  }
  syncCapOn();

  var laserHome = lab.laser.userData.home.clone();
  var laserHomeRot = { x: lab.laser.userData.homeRot.x, y: lab.laser.userData.homeRot.y, z: lab.laser.userData.homeRot.z };
  var LASER_KEYS = ["colloid", "nacl", "cuso4", "water"];
  var LASER_OBJ = { colloid: lab.prep, nacl: lab.nacl, cuso4: lab.cuso4, water: lab.water };
  function laserPose(key) {
    var bx = G.rowX[LASER_KEYS.indexOf(key)];
    return { pos: P(bx - 4.2, H.laserY, 0), rot: { x: 0, y: 0, z: Math.PI / 2 } };
  }

  // 倒水：瓶口要停在烧杯口正上方 1.5 cm
  var POUR_POSE = {
    pos: P(G.standX + 12.5, H.beakerY + 12.0, 0),
    rz: 1.85
  };
  // 吸液：滴管尖嘴伸进 FeCl₃ 试剂瓶的液面以下
  var FILL_POSE = { pos: P(G.fecl3X, 7.2, G.reagentZ), rot: { x: 0, y: 0, z: 0 } };
  // 滴加：滴管悬在烧杯口正上方，不伸进烧杯、不碰杯壁
  var DRIP_POSE = { pos: P(G.standX, H.beakerY + AF.SB_H + 1.4, 0), rot: { x: 0, y: 0, z: 0 } };

  function prepSurfY() {
    var ly = lab.prep.userData.levelY;
    if (!(ly > AF.SB_BOTTOM_Y)) ly = AF.SB_BOTTOM_Y;
    return lab.prep.position.y + ly;
  }

  function emitDrop() {
    lab.dropper.updateMatrixWorld(true);
    var tip = lab.dropper.localToWorld(new THREE.Vector3(0, 0, 0));
    if (AF.Sound) AF.Sound.squeeze();
    vfx.drip(tip, prepSurfY(), function () {
      if (sim.addDrop()) sim.dropperLevel = Math.max(0, sim.dropperLevel - 0.09);
    });
  }

  /* ============================================================ 自动动作 */
  function endSeq() {
    var k = seq ? seq.kind : null;
    seq = null;
    vfx.setStream(null);
    if (AF.Sound) AF.Sound.stopPour();
    if (k === "pour") {
      var R = REAGENT.dw;
      R.bottle.position.copy(R.home);
      R.bottle.rotation.copy(R.homeRot);
      setStopper(R, 0);
      HAND.off();
    } else if (k === "fill") {
      setStopper(REAGENT.fecl3, 0);
      lab.dropper.position.copy(lab.dropper.userData.home);
      lab.dropper.rotation.copy(lab.dropper.userData.homeRot);
      HAND.off();
    } else if (k === "drop") {
      lab.dropper.position.copy(lab.dropper.userData.home);
      lab.dropper.rotation.copy(lab.dropper.userData.homeRot);
      HAND.off();
    } else if (k === "move") {
      HAND.off();
    } else if (k === "laser") {
      if (!sim.laserOn) { HAND.off(); handOnLaser = false; }
    }
    refreshHint();
  }

  /* ---- 加蒸馏水 */
  function doPour() {
    if (seq) return;
    if (AF.Modes && !AF.Modes.guard("pour")) return;
    seq = { kind: "pour", t: 0, ph: 0, snd: false };
    AF.UI.hideInfo();
    HAND.bottle(lab.dw);
    if (AF.Sound) AF.Sound.clink(0.07);
    refreshHint();
  }

  function stepPourSeq(dt) {
    var s = seq, R = REAGENT.dw;
    s.t += dt;
    var t = s.t, kb;
    if (s.ph === 0) {
      setStopper(R, seg(t, 0, 0.75));
      kb = seg(t, 0.6, 1.5);
      R.bottle.position.set(
        AF.lerp(R.home.x, POUR_POSE.pos.x, kb),
        AF.lerp(R.home.y, POUR_POSE.pos.y, kb) + Math.sin(Math.PI * kb) * 2.6,
        AF.lerp(R.home.z, POUR_POSE.pos.z, kb));
      R.bottle.rotation.set(0, R.homeRot.y * (1 - kb), POUR_POSE.rz * kb);
      if (t >= 1.5) { s.ph = 1; s.t = 0; }
      return;
    }
    if (s.ph === 1) {
      R.bottle.position.copy(POUR_POSE.pos);
      R.bottle.rotation.set(0, 0, POUR_POSE.rz);
      R.bottle.updateMatrixWorld(true);
      var a = R.bottle.localToWorld(new THREE.Vector3(0, 10.15, 0));
      vfx.stream.material = vfx.streamMat;
      vfx.setStream(a, new THREE.Vector3(lab.prep.position.x, prepSurfY(), lab.prep.position.z));
      if (AF.Sound && !s.snd) { AF.Sound.startPour(0.10); s.snd = true; }
      sim.addWater(8 * dt);
      if (sim.water >= AF.Sim.WATER_TARGET - 0.001) {
        s.ph = 2; s.t = 0;
        vfx.setStream(null);
        if (AF.Sound) { AF.Sound.stopPour(); s.snd = false; }
      }
      return;
    }
    kb = 1 - seg(t, 0.1, 0.9);
    R.bottle.position.set(
      AF.lerp(R.home.x, POUR_POSE.pos.x, kb),
      AF.lerp(R.home.y, POUR_POSE.pos.y, kb) + Math.sin(Math.PI * kb) * 2.6,
      AF.lerp(R.home.z, POUR_POSE.pos.z, kb));
    R.bottle.rotation.set(0, R.homeRot.y * (1 - kb), POUR_POSE.rz * kb);
    setStopper(R, 1 - seg(t, 0.25, 0.9));
    if (t >= 1.0) endSeq();
  }

  /* ---- 滴管吸液 */
  function doFill() {
    if (seq) return;
    if (sim.dropperLevel > 0.95) { say("滴管已经吸满了"); return; }
    if (AF.Modes && !AF.Modes.guard("fill")) return;
    seq = { kind: "fill", t: 0, sq: false };
    HAND.part(lab.dropper);
    if (AF.Sound) AF.Sound.clink(0.05);
    refreshHint();
  }

  function stepFill(dt) {
    var s = seq, t = (s.t += dt);
    setStopper(REAGENT.fecl3, seg(t, 0, 0.7) * (1 - seg(t, 3.3, 4.0)));
    var home = lab.dropper.userData.home, hr = lab.dropper.userData.homeRot;
    var kd = seg(t, 0.7, 1.7) * (1 - seg(t, 3.0, 3.9));
    lab.dropper.position.lerpVectors(home, FILL_POSE.pos, kd);
    lab.dropper.position.y += Math.sin(Math.PI * kd) * 3.0;
    lab.dropper.rotation.set(0, 0, AF.lerp(hr.z, 0, kd));
    if (t > 1.7 && t < 3.0) {
      if (!s.sq) { s.sq = true; if (AF.Sound) AF.Sound.squeeze(); }
      sim.dropperLevel = Math.min(1, sim.dropperLevel + dt * 1.4);
    }
    if (t >= 4.0) endSeq();
  }

  /* ---- 逐滴加入 */
  function doDrop(v) {
    if (seq) return;
    if (sim.dropperLevel < 0.05) { say("滴管里还没有 FeCl₃ 溶液，先去吸液"); return; }
    if (AF.Modes && !AF.Modes.guard("drop")) return;
    seq = { kind: "drop", t: 0, left: v === undefined ? 1 : Math.max(1, v | 0), acc: 0, wait: 0, tEnd: null };
    HAND.part(lab.dropper);
    if (AF.Sound) AF.Sound.clink(0.05);
    refreshHint();
  }

  function stepDrop(dt) {
    var s = seq, t = (s.t += dt);
    var home = lab.dropper.userData.home, hr = lab.dropper.userData.homeRot;
    var kd = s.tEnd === null ? seg(t, 0, 1.1) : 1 - seg(t, s.tEnd, s.tEnd + 1.0);
    lab.dropper.position.lerpVectors(home, DRIP_POSE.pos, kd);
    lab.dropper.position.y += Math.sin(Math.PI * kd) * 3.5;
    lab.dropper.rotation.set(0, 0, AF.lerp(hr.z, 0, kd));
    if (s.tEnd !== null) {
      if (t >= s.tEnd + 1.0) endSeq();
      return;
    }
    if (t < 1.1) return;
    s.acc += dt;
    if (s.acc >= 0.9 && s.left > 0) { s.acc = 0; s.left--; emitDrop(); }
    if (s.left <= 0 && vfx.drops.length === 0) {
      s.wait += dt;
      if (s.wait > 0.4) s.tEnd = t;
    }
  }

  /* ---- 把烧杯端到台面上 */
  function doMove() {
    if (seq) return;
    if (sim.beakerOnBench) return;
    if (AF.Modes && !AF.Modes.guard("move")) return;
    if (sim.lampOn) {
      sim.moveHot = true;
      if (AF.Modes && !AF.Modes.silent) AF.Modes.event("MOVE_HOT");
    }
    seq = { kind: "move", t: 0, from: lab.prep.position.clone() };
    HAND.part(lab.prep);
    if (AF.Sound) AF.Sound.clink(0.07);
    refreshHint();
  }

  function stepMove(dt) {
    var s = seq, t = (s.t += dt);
    var a = s.from, b = prepBench, p = lab.prep.position, LIFT = 7.0;
    if (t < 0.5) {
      p.set(a.x, a.y + LIFT * seg(t, 0, 0.5), a.z);
    } else if (t < 1.3) {
      var k = seg(t, 0.5, 1.3);
      p.set(AF.lerp(a.x, b.x, k), a.y + LIFT, AF.lerp(a.z, b.z, k));
    } else {
      var k2 = seg(t, 1.3, 1.8);
      p.set(b.x, AF.lerp(a.y + LIFT, b.y, k2), b.z);
    }
    if (t >= 1.8) {
      p.copy(b);
      sim.beakerOnBench = true;
      if (AF.Sound) AF.Sound.contact("glass", 0.5);
      endSeq();
    }
  }

  /* ---- 激光笔 */
  function doLaser(v) {
    if (seq) return;
    if (v === null || v === undefined) {
      if (!sim.laserOn && !handOnLaser &&
          lab.laser.position.distanceTo(laserHome) < 0.02) return;
      seq = { kind: "laser", t: 0, target: null, from: lab.laser.position.clone(), fromRot: lab.laser.rotation.clone() };
      if (!handOnLaser) { HAND.part(lab.laser, 1e9, LASER_FORE); handOnLaser = true; }
      if (AF.Sound) AF.Sound.click();
      refreshHint();
      return;
    }
    if (LASER_KEYS.indexOf(v) < 0) return;
    if (v === "colloid" && !sim.beakerOnBench) { say("先把烧杯取下来放到台面上"); return; }
    if (sim.laserOn && sim.laserTarget === v) return;
    if (AF.Modes && !AF.Modes.guard("laser")) return;
    seq = { kind: "laser", t: 0, target: v, from: lab.laser.position.clone(), fromRot: lab.laser.rotation.clone() };
    if (!handOnLaser) { HAND.part(lab.laser, 1e9, LASER_FORE); handOnLaser = true; }
    if (AF.Sound) AF.Sound.click();
    refreshHint();
  }

  function stepLaser(dt) {
    var s = seq, t = (s.t += dt);
    var lp = s.target ? laserPose(s.target) : { pos: laserHome, rot: laserHomeRot };
    var k = seg(t, 0, 1.0);
    lab.laser.position.lerpVectors(s.from, lp.pos, k);
    lab.laser.position.y += Math.sin(Math.PI * k) * 3.0;
    lab.laser.rotation.set(
      AF.lerp(s.fromRot.x, lp.rot.x, k),
      AF.lerp(s.fromRot.y, lp.rot.y, k),
      AF.lerp(s.fromRot.z, lp.rot.z, k));
    sim.laserOn = false;
    sim.laserTarget = null;
    if (k >= 1 && s.target) { sim.laserOn = true; sim.laserTarget = s.target; }
    if (t >= (s.target ? 1.25 : 1.1)) endSeq();
  }

  function stepSeq(dt) {
    if (!seq) return;
    if (seq.kind === "pour") stepPourSeq(dt);
    else if (seq.kind === "fill") stepFill(dt);
    else if (seq.kind === "drop") stepDrop(dt);
    else if (seq.kind === "move") stepMove(dt);
    else if (seq.kind === "laser") stepLaser(dt);
  }

  /* ------------------------------------------------------- 酒精灯帽 / 灯 */
  // 灯灭时灯帽盖在灯口上，点灯时先摘下来放到台面
  function doLamp(v) {
    if (seq || lampSeq) return;
    var want = v === undefined ? !sim.lampOn : !!v;
    if (want === sim.lampOn) return;
    if (AF.Modes && !AF.Modes.guard("lamp")) return;
    capFree = false;
    capK = capOnLamp ? 0 : 1;
    capWant = want ? 1 : 0;
    capOnLamp = !want;
    if (want) sim.capped = false;
    lampSeq = { want: want, t: 0, stage: 0 };
    HAND.cap();
    if (AF.Sound) AF.Sound.click();
    refreshHint();
  }

  // 盖灯帽熄灯（不能用嘴吹）
  function doCap() {
    if (seq || lampSeq) return;
    if (!sim.lampOn && sim.capped) return;
    if (AF.Modes && !AF.Modes.guard("cap")) return;
    capFree = false;
    capK = capOnLamp ? 0 : 1;
    capWant = 0;
    capOnLamp = true;
    lampSeq = { want: false, t: 0, stage: 0 };
    HAND.cap();
    if (AF.Sound) AF.Sound.click();
    refreshHint();
  }

  function stepLamp(dt) {
    syncCapOn();
    if (!capFree) {
      capK = AF.damp(capK, capWant, 4.2, dt);
      var e = capK * capK * (3 - 2 * capK);
      lab.lampCap.position.lerpVectors(capOn, capOff, e);
      lab.lampCap.position.y += Math.sin(Math.PI * e) * 2.8;
    }
    // 装置还没搭好时，灯帽跟着灯一起动
    if (AF.Assembly && !AF.Assembly.isComplete() && capOnLamp && !capFree) {
      lab.lampCap.position.copy(capOn);
      capK = 0; capWant = 0;
    }

    if (!lampSeq) return;
    lampSeq.t += dt;
    if (lampSeq.stage === 0 && lampSeq.t >= 1.05) {
      if (!lampSeq.want) {
        sim.lampOn = false; sim.capped = true;
        HAND.off(); lampSeq = null;
        refreshHint();
        return;
      }
      lampSeq.stage = 1;
      HAND.match();
    }
    if (lampSeq.stage === 1 && lampSeq.t >= 1.85) {
      sim.lampOn = true; sim.capped = false;
      lampSeq = null;
      refreshHint();
    }
  }

  /* ============================================================ 手动操作 */
  AF.Manual.init({ camera: camera, toast: say, sound: AF.Sound });
  AF.Manual.onGrabStart = function () { guardMemo = {}; demoStep = null; };

  // 台面上摆着的东西：拖着别的器材经过时，矮的抬起来越过，高的挡住并出声
  AF.Manual.addBlocker({ x: G.waterX, z: G.reagentZ, r: 3.0, top: 13.8, mat: "glass" });
  AF.Manual.addBlocker({ x: G.fecl3X, z: G.reagentZ, r: 3.0, top: 13.8, mat: "glass" });
  [1, 2, 3].forEach(function (i) {
    AF.Manual.addBlocker({ x: G.rowX[i], z: G.rowZ, r: 3.1, top: 7.2, mat: "glass" });
  });
  AF.Manual.addBlocker({ x: MATCHBOX.x, z: MATCHBOX.z, r: 2.3, top: 1.2, mat: "paper" });
  AF.Manual.addBlocker({ x: G.baseCX, z: 0, r: 9, top: 1.6, mat: "metal" });
  AF.Manual.addBlocker({ x: capOff.x, z: capOff.z, r: 1.9, top: 2.3, mat: "glass" });

  /* ---- 灯帽：摘下来放台面，盖回去熄灯 */
  var capZoneLamp = {
    id: "lamp", at: P(capOn.x, capOn.y + 1.0, capOn.z), r: 4.2,
    pose: { pos: capOn, rot: { x: 0, y: 0, z: 0 } },
    enabled: function () {
      capZoneLamp.at.set(capOn.x, capOn.y + 1.0, capOn.z);
      return canGrab();
    },
    enter: function () {
      // 从灯上往下取：这一步本身就是「取下灯帽」，已经由 onGrab 里的 lamp 守卫管过
      if (capFromLamp) return true;
      return tryGuard("cap");
    },
    hold: function (z, dt, t) {
      if (!sim.lampOn || t < 0.35) return;
      sim.lampOn = false;
      if (AF.Sound) AF.Sound.contact("glass", 0.5);
      say("灯帽盖上，酒精灯熄灭了");
    },
    release: function () { capOnLamp = true; capWant = 0; capK = 0; sim.capped = true; return true; }
  };
  AF.Manual.add({
    id: "lampcap", kind: "carry", obj: lab.lampCap, mat: "glass", r: 1.9, carryZ: capOff.z,
    enabled: canGrab,
    why: function () { return "装置还没搭好，先把零件装到位"; },
    rest: function () {
      return { pos: capOnLamp ? capOn : capOff, rot: { x: 0, y: 0, z: 0 } };
    },
    onGrab: function () {
      if (capOnLamp) {
        if (AF.Modes && !AF.Modes.guard("lamp")) return false;
        sim.capped = false;
      }
      capFromLamp = capOnLamp;
      capFree = true;
      capWant = capOnLamp ? 0 : 1;
      capK = capWant;
      return true;
    },
    zones: [
      {
        id: "bench", at: P(capOff.x, capOff.y + 1.0, capOff.z), r: 5.0,
        pose: { pos: capOff, rot: { x: 0, y: 0, z: 0 } },
        release: function () { capOnLamp = false; capWant = 1; capK = 1; sim.capped = false; return true; }
      },
      capZoneLamp
    ]
  });

  /* ---- 火柴：先在磷面上划着，再凑到灯芯 */
  var lampHomePos = (partHome("lamp") || { pos: lab.lamp.position.clone() }).pos;
  var wickAt = P(lampHomePos.x, lampHomePos.y + AF.LAMP_WICK_Y + 0.3, lampHomePos.z);
  var wickPose = P(lampHomePos.x - 1.68, lampHomePos.y + AF.LAMP_WICK_Y - 2.77, lampHomePos.z);
  AF.Manual.add({
    id: "match", kind: "carry", obj: matchObj, mat: "wood", r: 0.7, minY: 0.1,
    carryZ: MATCHBOX.z,
    enabled: canGrab,
    rest: function () { return { pos: matchHome, rot: matchHomeRot }; },
    onDropOut: function () { matchLit = false; },
    onRelease: function () { matchLit = false; },
    zones: [
      {
        id: "strike", at: P(MATCHBOX.x, 1.3, MATCHBOX.z + 0.5), r: 3.4,
        pose: { pos: P(MATCHBOX.x - 3.47, 0.82, MATCHBOX.z + 0.6), rot: { x: 0, y: 0, z: -1.45 } },
        hold: function (z, dt, t) {
          if (matchLit || t < 0.22) return;
          matchLit = true;
          if (AF.Sound) { AF.Sound.contact("wood", 0.9); AF.Sound.click(0.5); }
          say("火柴划着了");
        }
      },
      {
        id: "wick", at: wickAt, r: 3.6,
        pose: { pos: wickPose, rot: { x: 0, y: 0, z: -0.5 } },
        enter: function (z) {
          z._done = false;
          // 灯帽盖着时火柴够不到灯芯：这是物理上做不到，不是步骤顺序问题
          if (capOnLamp) { say(free() ? "灯帽盖着，火柴够不到灯芯" : "灯帽还盖着，先把它取下来"); return false; }
          if (sim.lampOn) return false;
          return true;
        },
        hold: function (z, dt, t) {
          if (!matchLit || z._done || t < 0.4) return;
          z._done = true;
          if (!tryGuard("lamp")) return;
          sim.lampOn = true; sim.capped = false;
          if (AF.Sound) AF.Sound.contact("wood", 0.4);
          say("酒精灯点着了");
        }
      }
    ]
  });

  /* ---- 蒸馏水试剂瓶：拖到烧杯口上方，按住不动就倒水，加到 40 mL 自动停 */
  function stopManualPour() {
    if (!mPour) return;
    setStopper(REAGENT.dw, 0);
    vfx.setStream(null);
    if (AF.Sound) AF.Sound.stopPour();
    mPour = null;
  }
  AF.Manual.add({
    id: "dw", kind: "carry", obj: lab.dw, mat: "glass", r: 3.0, carryZ: G.reagentZ,
    enabled: canGrab,
    why: function () { return "装置还没搭好，先把零件装到位"; },
    rest: function () {
      return restOf("dw", REAGENT.dw.home,
        { x: REAGENT.dw.homeRot.x, y: REAGENT.dw.homeRot.y, z: REAGENT.dw.homeRot.z });
    },
    onGrab: function () { if (AF.Sound) AF.Sound.clink(0.07); },
    zones: [{
      id: "pour", at: P(G.standX, H.beakerY + 9.0, 0), r: 6.0,
      pose: { pos: POUR_POSE.pos, rot: { x: 0, y: 0, z: POUR_POSE.rz } },
      enter: function () {
        if (sim.water >= 39.5) { say("烧杯里的水已经够 40 mL 了"); return false; }
        return tryGuard("pour");
      },
      hold: function (z, dt, t) {
        var R = REAGENT.dw;
        if (!mPour) mPour = { snd: false, full: false };
        setStopper(R, seg(t, 0, 0.6));
        var on = t > 0.8 && sim.water < AF.Sim.WATER_TARGET - 0.001;
        if (on) {
          R.bottle.updateMatrixWorld(true);
          var a = R.bottle.localToWorld(new THREE.Vector3(0, 10.15, 0));
          vfx.stream.material = vfx.streamMat;
          vfx.setStream(a, new THREE.Vector3(lab.prep.position.x, prepSurfY(), lab.prep.position.z));
          if (AF.Sound && !mPour.snd) { AF.Sound.startPour(0.10); mPour.snd = true; }
          sim.addWater(8 * dt);
          if (sim.water >= AF.Sim.WATER_TARGET - 0.001 && !mPour.full) {
            mPour.full = true;
            say("已经加到 40 mL");
          }
        } else if (mPour.snd) {
          vfx.setStream(null);
          if (AF.Sound) AF.Sound.stopPour();
          mPour.snd = false;
        }
      },
      leave: function () { stopManualPour(); }
    }]
  });

  /* ---- 胶头滴管：到 FeCl₃ 瓶口吸液，到烧杯口上方悬空逐滴加入 */
  AF.Manual.add({
    id: "dropper", kind: "carry", obj: lab.dropper, mat: "glass", r: 0.9, carryZ: G.dropZ,
    enabled: canGrab,
    why: function () { return "装置还没搭好，先把零件装到位"; },
    rest: function () {
      var h = lab.dropper.userData.home, r = lab.dropper.userData.homeRot;
      return { pos: h, rot: { x: r.x, y: r.y, z: r.z } };
    },
    zones: [
      {
        id: "fill", at: P(G.fecl3X, 13.0, G.reagentZ), r: 5.0,
        pose: FILL_POSE,
        enter: function (z) {
          z._sq = false;
          if (sim.dropperLevel > 0.95) { say("滴管已经吸满了"); return false; }
          return tryGuard("fill");
        },
        hold: function (z, dt, t) {
          setStopper(REAGENT.fecl3, seg(t, 0, 0.6));
          if (t > 0.8) {
            if (!z._sq) { z._sq = true; if (AF.Sound) AF.Sound.squeeze(); }
            sim.dropperLevel = Math.min(1, sim.dropperLevel + dt * 1.3);
          }
        },
        leave: function () { setStopper(REAGENT.fecl3, 0); }
      },
      {
        id: "drip", at: P(G.standX, H.beakerY + 8.5, 0), r: 5.0,
        pose: DRIP_POSE,
        enter: function (z) {
          z._acc = 0;
          if (sim.dropperLevel < 0.05) { say("滴管里还没有 FeCl₃ 溶液，先去吸液"); return false; }
          return true;
        },
        hold: function (z, dt, t) {
          if (t < 0.55) return;
          z._acc += dt;
          if (z._acc < 0.9) return;
          z._acc = 0;
          if (sim.dropperLevel < 0.05) return;
          if (!AF.Modes || AF.Modes.guard("drop")) emitDrop();
        }
      }
    ]
  });

  /* ---- 玻璃棒：伸进烧杯里搅（标准模式拦下：搅拌会让胶体聚沉） */
  var stirZone = {
    id: "stir", at: P(G.standX, H.beakerY + 5.0, 0), r: 5.0,
    pose: { pos: P(G.standX, H.beakerY + 0.85, 0), rot: { x: 0, y: 0, z: 0 } },
    enabled: function () {
      var p = lab.prep.position;
      stirZone.at.set(p.x, p.y + 5.0, p.z);
      stirZone.pose.pos.set(p.x, p.y + 0.85, p.z);
      return canGrab();
    },
    enter: function () { return tryGuard("stir"); },
    hold: function (z, dt, t) {
      // 还没加 FeCl₃ 时搅的是清水，什么也不会发生
      if (sim.drops > 0) sim.stir += dt * 0.9;
      stirZone.pose.pos.x = lab.prep.position.x + Math.cos(t * 5.5) * 0.85;
      stirZone.pose.pos.z = lab.prep.position.z + Math.sin(t * 5.5) * 0.85;
    },
    leave: function () {
      stirZone.pose.pos.set(lab.prep.position.x, lab.prep.position.y + 0.85, lab.prep.position.z);
    }
  };
  AF.Manual.add({
    id: "rod", kind: "carry", obj: lab.rod, mat: "glass", r: 0.6, carryZ: G.rodZ,
    enabled: canGrab,
    rest: function () {
      var h = lab.rod.userData.home, r = lab.rod.userData.homeRot;
      return { pos: h, rot: { x: r.x, y: r.y, z: r.z } };
    },
    zones: [stirZone]
  });

  /* ---- 激光笔：拖到某只烧杯左侧，按住就出光 */
  AF.Manual.add({
    id: "laser", kind: "carry", obj: lab.laser, mat: "metal", r: 0.9, carryZ: G.laserZ,
    enabled: canGrab,
    rest: function () {
      if (sim.laserOn && sim.laserTarget) {
        var lp = laserPose(sim.laserTarget);
        return { pos: lp.pos, rot: lp.rot };
      }
      return { pos: laserHome, rot: laserHomeRot };
    },
    onGrab: function () { HAND.off(); handOnLaser = false; },
    zones: LASER_KEYS.map(function (key) {
      var lp = laserPose(key);
      var z = {
        id: key, at: P(lp.pos.x + 2.2, H.laserY + 0.6, 0), r: 5.2,
        pose: { pos: lp.pos, rot: lp.rot },
        enter: function () {
          if (!tryGuard("laser")) return false;
          sim.laserTarget = key; sim.laserOn = false;
          return true;
        },
        hold: function (zz, dt, t) { if (t > 0.25) sim.laserOn = true; },
        leave: function () { sim.laserOn = false; sim.laserTarget = null; }
      };
      if (key === "colloid") z.enabled = function () { return sim.beakerOnBench; };
      return z;
    })
  });

  /* ---- 制备烧杯：从石棉网上端下来，放到台面上最左边的空位 */
  AF.Manual.add({
    id: "prep", kind: "carry", obj: lab.prep, mat: "glass", r: 3.0, carryZ: 0,
    enabled: canGrab,
    rest: function () {
      return restOf("prep", sim.beakerOnBench ? prepBench : prepStand,
        { x: 0, y: 0, z: 0 });
    },
    zones: [{
      id: "bench", at: P(prepBench.x, 2.0, prepBench.z), r: 6.0,
      pose: { pos: prepBench, rot: { x: 0, y: 0, z: 0 } },
      enter: function () {
        if (sim.beakerOnBench) return false;
        return tryGuard("move");
      },
      release: function () {
        if (sim.lampOn) {
          sim.moveHot = true;
          if (AF.Modes && !AF.Modes.silent) AF.Modes.event("MOVE_HOT");
        }
        sim.beakerOnBench = true;
        if (AF.Sound) AF.Sound.contact("glass", 0.5);
        return true;
      }
    }]
  });

  /* ---- 存档点：每一步开始时记一次，"重置这一步"回到这里 */
  function checkpoint() {
    ckpt = {
      step: AF.Modes ? AF.Modes.stepIndex() : 0,
      sim: sim.snapshot(),
      asm: AF.Assembly ? AF.Assembly.snapshot() : null,
      cap: capOnLamp
    };
    ckpts[ckpt.step] = ckpt;
  }

  // 按了"演示这一步"：记住是哪一步，方便演示完再回到它
  function markDemo() { demoStep = AF.Modes ? AF.Modes.stepIndex() : 0; }

  function restoreProps() {
    Object.keys(REAGENT).forEach(function (k) {
      var R = REAGENT[k];
      R.bottle.position.copy(R.home);
      R.bottle.rotation.copy(R.homeRot);
      setStopper(R, 0);
    });
    lab.dropper.position.copy(lab.dropper.userData.home);
    lab.dropper.rotation.copy(lab.dropper.userData.homeRot);
    mPour = null;
    vfx.setStream(null);
    if (AF.Sound) { AF.Sound.stopPour(); AF.Sound.stopRise(); }
  }

  function resetStep() {
    // 刚看过某一步的演示：回到那一步的开头，学生自己再拖一遍
    var i = demoStep !== null ? demoStep : (ckpt ? ckpt.step : 0);
    var c = ckpts[i] || ckpt;
    if (!c) return;
    demoStep = null;
    if (AF.Demo && AF.Demo.isActive()) AF.Demo.stop();
    seq = null; lampSeq = null;
    HAND.off(); handOnLaser = false;
    sim.restore(c.sim);                 // 先恢复仿真：手动器材的"原位"是跟着仿真状态走的
    if (AF.Assembly && c.asm) AF.Assembly.restore(c.asm);
    AF.Manual.reset();
    restoreProps();
    capFree = false; capOnLamp = c.cap; capFromLamp = false;
    capWant = capOnLamp ? 0 : 1; capK = capWant;
    syncCapOn();
    lab.lampCap.position.copy(capOnLamp ? capOn : capOff);
    matchLit = false;
    vfx.reset();
    if (AF.Params) AF.Params.sync();
    if (AF.Modes) AF.Modes.rewind(c.step);
    AF.UI.hideInfo();
    refreshHint();
    UI.update(sim);
    syncButtons();
    say("已重置这一步：现在自己拖一遍");
  }

  /* ------------------------------------------------------------------ ui */
  var UI = AF.UI.init();  UI.update(sim);
  if (AF.Layout) AF.Layout.init();
  if (AF.Params) AF.Params.build(sim);
  if (AF.Learn) AF.Learn.init();

  var btn = {
    pour: $("btn-pour"), lamp: $("btn-lamp"), fill: $("btn-fill"), drop: $("btn-drop"),
    cap: $("btn-cap"), move: $("btn-move"), laser: $("btn-laser"),
    step: $("btn-step"), demo: $("btn-demo"), reset: $("btn-reset")
  };
  btn.pour.addEventListener("click", function () { markDemo(); doPour(); });
  btn.lamp.addEventListener("click", function () { markDemo(); doLamp(true); });
  btn.fill.addEventListener("click", function () { markDemo(); doFill(); });
  btn.drop.addEventListener("click", function () { markDemo(); doDrop(1); });
  btn.cap.addEventListener("click", function () { markDemo(); doCap(); });
  btn.move.addEventListener("click", function () { markDemo(); doMove(); });
  btn.laser.addEventListener("click", function () {
    markDemo();
    var t = AF.Modes ? AF.Modes.nextLaserTarget() : null;
    doLaser(t);
  });
  btn.reset.addEventListener("click", function () { reset(); });
  btn.step.addEventListener("click", function () { resetStep(); });
  btn.demo.addEventListener("click", function () {
    if (AF.Demo.isActive()) { AF.Demo.stop(); return; }
    if (!document.body.classList.contains("demo-ready")) {
      document.body.classList.add("demo-ready");
      btn.demo.textContent = "开始演示";
      return;
    }
    document.body.classList.remove("demo-ready");
    btn.demo.textContent = "自动演示";
    AF.Demo.start();
  });

  // 下一步该按哪个按钮（用来把那个按钮标成主色）
  function nextAction() {
    if (seq || lampSeq) return null;
    if (!asmOK()) return null;
    var id = AF.Modes ? AF.Modes.currentStepId() : null;
    if (id === "water") return "pour";
    if (id === "light") return "lamp";
    if (id === "drip") return sim.dropperLevel < 0.5 ? "fill" : "drop";
    if (id === "brown") return "cap";
    if (id === "move") return "move";
    if (id === "tyndall" || id === "cmp1" || id === "cmp2") return "laser";
    return null;
  }

  var ACT_KEYS = ["pour", "lamp", "fill", "drop", "cap", "move", "laser"];

  function syncButtons() {
    var na = nextAction();
    var allow = AF.Modes ? AF.Modes.acts() : null;
    var lt = AF.Modes ? AF.Modes.nextLaserTarget() : null;
    btn.laser.textContent = lt === "colloid" ? "照射 Fe(OH)₃ 胶体"
      : lt === "nacl" ? "照射 NaCl 溶液"
      : lt === "cuso4" ? "照射 CuSO₄ 溶液"
      : lt === "water" ? "照射蒸馏水"
      : "关闭激光笔";
    btn.pour.disabled = !!seq || sim.water >= 39.5;
    btn.lamp.disabled = !!seq || !!lampSeq || sim.lampOn;
    btn.fill.disabled = !!seq || sim.dropperLevel > 0.95;
    btn.drop.disabled = !!seq || sim.dropperLevel < 0.05 || sim.drops >= 6;
    btn.cap.disabled = !!seq || !!lampSeq || (!sim.lampOn && sim.capped);
    btn.move.disabled = !!seq || sim.beakerOnBench;
    btn.laser.disabled = !!seq;

    ACT_KEYS.forEach(function (k) {
      btn[k].classList.toggle("btn-primary", na === k);
      btn[k].classList.toggle("btn-ghost", na !== k);
      btn[k].hidden = !!(allow && allow.indexOf(k) < 0);
    });
    var frontOn = ACT_KEYS.some(function (k) { return !btn[k].hidden; });
    $("ag-front").hidden = !frontOn;
    $("ag-back").hidden = true;
    // 探索模式没有步骤按钮，也没有"重置这一步"（没有步骤可重置）
    var std = !AF.Modes || AF.Modes.getMode() === "standard";
    $("ag-cap").hidden = !(std && frontOn);
    btn.step.hidden = !std;
    btn.step.textContent = demoStep !== null ? "重做这一步" : "重置这一步";
    if (AF.Layout) AF.Layout.measure();
  }

  var PART_NAME = { gauze: "石棉网", lamp: "酒精灯", prep: "100 mL 小烧杯", dw: "蒸馏水", fecl3: "饱和 FeCl₃ 溶液" };

  function refreshHint() {
    var t = "";
    var explore = !!(AF.Modes && AF.Modes.getMode() === "explore");
    if (AF.Assembly && !AF.Assembly.isComplete()) {
      var n = AF.Assembly.nextNeeded();
      t = n
        ? "把台面上的零件拖到装置里。下一件：<b>" + (PART_NAME[n.id] || n.id) + "</b>（靠近目标位置会自动吸附）。"
        : "装置还没装完，继续把台面上的零件拖到位置。";
    } else if (seq) {
      if (seq.kind === "pour") t = "把蒸馏水倒进小烧杯，加到 40 mL 会自动停。";
      else if (seq.kind === "fill") t = "用胶头滴管吸取饱和 FeCl₃ 溶液。";
      else if (seq.kind === "drop") t = "滴管悬在烧杯口正上方，逐滴加入 5~6 滴。";
      else if (seq.kind === "move") t = "把烧杯从石棉网上取下来，放到台面上最左边的空位。";
      else if (seq.kind === "laser") t = seq.target ? "激光笔水平对准烧杯，从侧面观察光路。" : "把激光笔放回台面。";
    } else if (lampSeq) {
      t = lampSeq.want ? "取下灯帽，划火柴点燃酒精灯。" : "把灯帽盖回酒精灯上熄灯。";
    } else if (explore) {
      t = "探索模式：自己动手。按住器材并拖动就能操作；忘了怎么做，切到标准模式看一遍演示。";
    } else if (sim.phase === "floc") {
      t = "液体变浑浊了，杯底出现红褐色沉淀——胶体已经聚沉。";
    } else if (sim.water < 39.5) {
      t = "第一步：向 100 mL 小烧杯里加入 40 mL <b>蒸馏水</b>。按住蒸馏水试剂瓶，拖到烧杯口上方按住不动。";
    } else if (!sim.lampOn && sim.drops === 0) {
      t = "水加好了。取下灯帽放到台面上，划火柴点燃酒精灯，用外焰加热石棉网。";
    } else if (!sim.lampOn && sim.drops > 0 && sim.colloid < 0.95 && !sim.hot()) {
      t = "酒精灯已经熄了，液体还没变成红褐色：重新点燃酒精灯继续加热。";
    } else if (sim.lampOn && !sim.hot()) {
      t = "正在升温（" + sim.T.toFixed(0) + " ℃）。等水沸腾：杯底的气泡越往上越大、液面翻腾、杯口有白色水汽。";
    } else if (sim.drops < 5) {
      t = sim.dropperLevel < 0.05
        ? "水开了。用胶头滴管到 FeCl₃ 试剂瓶口吸液，再拖到烧杯口正上方悬空逐滴加入 5~6 滴。"
        : "把滴管拖到烧杯口正上方悬空，逐滴加入 5~6 滴饱和 FeCl₃ 溶液。";
    } else if (sim.colloid < 0.95) {
      t = "继续煮沸，液体由浅黄变成棕黄，最后变成红褐色（成胶进度 " + Math.round(sim.colloid * 100) + "%）。";
    } else if (sim.lampOn) {
      t = "红褐色已经出现，<b>立即停止加热</b>：把灯帽盖回酒精灯上。久热会使胶体聚沉。";
    } else if (!sim.beakerOnBench) {
      t = "胶体已制得。把烧杯从石棉网上取下来，放到台面上最左边的空位。";
    } else if (!sim.seen.colloid) {
      t = "用红色激光笔水平照射 Fe(OH)₃ 胶体，从侧面观察：胶体里会出现一条光亮的通路。";
    } else if (!sim.seen.nacl || !sim.seen.cuso4) {
      t = "对照实验：把激光笔依次移到 NaCl 溶液和 CuSO₄ 溶液的左侧照射，溶液里看不到光路。";
    } else if (!sim.seen.water) {
      t = "最后照射蒸馏水：纯水里同样没有光路。";
    } else {
      t = "实验完成。胶体有丁达尔效应，溶液和纯水没有。右侧可以看方程式和思考题。";
    }
    var w = AF.Params ? AF.Params.warn(sim) : "";
    if (w) t = "<b>" + w + "</b>";
    UI.hint(t);
  }

  /* -------------------------------------------------------------- stats */
  var STATS = {
    box: $("stats"), fps: $("s-fps"), ms: $("s-ms"), calls: $("s-calls"),
    tris: $("s-tris"), tex: $("s-tex"), geo: $("s-geo"),
    on: false, frames: 0, acc: 0
  };

  function statsOn(on) {
    STATS.on = on;
    STATS.box.hidden = !on;
    STATS.frames = 0; STATS.acc = 0;
  }

  function statsPaint(fps, ms) {
    var info = renderer.info;
    STATS.fps.textContent = fps;
    STATS.ms.textContent = ms.toFixed(1);
    STATS.calls.textContent = info.render.calls;
    STATS.tris.textContent = (info.render.triangles / 1000).toFixed(0);
    STATS.tex.textContent = info.memory.textures;
    STATS.geo.textContent = info.memory.geometries;
  }

  window.addEventListener("keydown", function (e) {
    if (e.key === "p" || e.key === "P") statsOn(!STATS.on);
    if (e.key === "m" || e.key === "M") { if (AF.Sound) AF.Sound.setEnabled(!AF.Sound.isEnabled()); }
  });

  Array.prototype.forEach.call(document.querySelectorAll(".views button"), function (b) {
    b.addEventListener("click", function () {
      var v = VIEWS[b.getAttribute("data-view")];
      if (!v) return;
      try { localStorage.removeItem(CAM_KEY); } catch (e2) {}
      goal.az = v.az; goal.pol = v.pol; goal.dist = v.dist;
      goal.tx = v.tx; goal.ty = v.ty; goal.tz = v.tz;
    });
  });

  var optLabels = $("opt-labels");
  optLabels.addEventListener("change", function () {
    labelBox.style.display = optLabels.checked ? "" : "none";
  });

  var segBtns = Array.prototype.slice.call(document.querySelectorAll("#init-seg button"));
  function syncSeg() {
    segBtns.forEach(function (b) {
      b.classList.toggle("on", b.getAttribute("data-init") === AF.Assembly.initial);
    });
  }
  segBtns.forEach(function (b) {
    b.addEventListener("click", function () {
      AF.Assembly.initial = b.getAttribute("data-init");
      syncSeg();
      if (AF.Demo && AF.Demo.isActive()) {
        AF.Demo.stop();
        AF.Demo.start();          // 演示中切换 → 重头按新状态演
      } else {
        reset();
        AF.Assembly.setInitial(AF.Assembly.initial);
        syncCapOn();
        lab.lampCap.position.copy(capOn);
        jumpTo(AF.Assembly.isComplete() ? VIEWS.overview : VIEWS.parts);
      }
    });
  });
  syncSeg();

  /* -------------------------------------------------------------- reset */
  function reset(keepAsm) {
    if (AF.Demo && AF.Demo.isActive()) AF.Demo.stop();
    seq = null; lampSeq = null;
    HAND.off(); handOnLaser = false;
    sim.reset();                       // 先恢复仿真，手动器材的"原位"才落得对
    if (AF.Assembly && !keepAsm) AF.Assembly.setInitial(AF.Assembly.initial);
    AF.Manual.reset();
    restoreProps();
    capFree = false; capOnLamp = true; capFromLamp = false;
    capWant = 0; capK = 0;
    syncCapOn();
    lab.lampCap.position.copy(capOn);
    matchLit = false;
    guardMemo = {};
    vfx.reset();
    if (AF.Params) AF.Params.sync();
    if (AF.Modes) AF.Modes.reset();
    AF.UI.hideInfo();
    refreshHint();
    UI.update(sim);
    syncButtons();
    ckpts = {}; demoStep = null;
    checkpoint();
  }

  AF.app = {
    sim: sim, vfx: vfx, lab: lab, scene: scene, renderer: renderer, camera: camera,
    goal: goal, useHand: true,
    resetAll: function (keepAsm) { reset(keepAsm); },
    checkpoint: checkpoint,
    resetStep: resetStep,
    // 演示用：动作入口在上一个动作没结束时是直接 return 的，
    // 演示必须等这些动作落定再发下一个，否则动作会被静默丢掉。
    busy: function () {
      return !!seq || !!lampSeq ||
        !!(AF.Assembly && AF.Assembly.isBusy && AF.Assembly.isBusy());
    },
    hand: function (k) { if (k === "off") { HAND.off(); handOnLaser = false; } },
    // 面板里的方程式 / 思考题点击后飞到对应装置
    focus: function (x, y, z, r, az, pol) {
      goal.tx = x; goal.ty = y; goal.tz = z;
      goal.dist = AF.clamp(r * 3.1, 44, 240);
      goal.az = az === undefined ? goal.az : az;
      goal.pol = pol === undefined ? goal.pol : pol;
    },
    act: function (k, v) {
      if (k === "pour") return doPour();
      if (k === "lamp") return doLamp(v);
      if (k === "fill") return doFill();
      if (k === "drop") return doDrop(v);
      if (k === "cap") return doCap();
      if (k === "move") return doMove();
      if (k === "laser") return doLaser(v);
      if (k === "reset") return reset();
    }
  };

  AF.Hand.load(function (err) {
    if (err) { console.warn("hand:", err); return; }
    // 手是半透明的示意，不该在环境光遮蔽里投出一圈暗边
    if (AF.Post && AF.Post.setAOIgnore && AF.Hand.root) AF.Post.setAOIgnore([AF.Hand.root]);
  });

  // 演示里的「摆放器材」：手跟着把器材送到位
  var carryId = null;
  if (AF.Assembly && AF.Assembly.placeAnimated) {
    var _place = AF.Assembly.placeAnimated;
    AF.Assembly.placeAnimated = function (id) {
      var ok = _place(id);
      if (ok && HAND.on()) {
        var p = AF.Assembly.get(id);
        if (p) { HAND.part(p.obj); carryId = id; }
      }
      return ok;
    };
  }

  AF.Modes.onSwitch = function () { reset(); };
  AF.Modes.onRestart = function () { reset(); };
  AF.Modes.onAdvance = function (step) {
    if (demoStep !== null && demoStep < step) say("演示完了：按「重做这一步」自己拖一遍");
    checkpoint();
  };
  AF.Modes.init();

  /* ------------------------------------------------------------ resize */
  function resize() {
    var w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    if (AF.Layout) { AF.Layout.measure(); AF.Layout.applyCamera(camera); }
    else { camera.aspect = w / h; camera.updateProjectionMatrix(); }
    sizeBgTarget();
    if (AF.Post) AF.Post.resize(w, h);
    measureBlocks();
  }
  window.addEventListener("resize", resize);
  resize();
  setInterval(measureBlocks, 1000);

  // 没装完时默认给"零件台面"机位
  if (AF.Assembly && !AF.Assembly.isComplete()) jumpTo(VIEWS.parts);
  applyCamera();

  /* ------------------------------------------------ 折射材质 / 后处理 */
  var REFR_MESHES = [];
  scene.traverse(function (o) {
    if (!o.isMesh || !o.material) return;
    if (AF.refr.users && AF.refr.users.indexOf(o.material) >= 0) REFR_MESHES.push(o);
  });
  var HIDE = [];
  (function () {
    var seen = [];
    var all = (lab.refractHide || []).concat(REFR_MESHES);
    for (var i = 0; i < all.length; i++) {
      if (all[i] && seen.indexOf(all[i]) < 0) { seen.push(all[i]); HIDE.push(all[i]); }
    }
  })();
  var hideWas = new Array(HIDE.length);

  if (AF.Post) {
    AF.Post.setAOIgnore([]);
    AF.Post.init(renderer, window.innerWidth, window.innerHeight);
  }

  /* -------------------------------------------------------------- loop */
  var clock = new THREE.Clock();
  var uiTick = 0;
  var worldClock = 0;
  var soundBubble = 0;

  function stepWorld(dt) {
    // 演示时略微放慢，让现象有足够时间被看清；真正的节奏由 demo.js 的
    // until 条件（等现象真的出现）和旁白结束信号控制。
    if (AF.Demo && AF.Demo.active) dt *= 0.8;
    worldClock += dt;
    if (AF.Assembly) AF.Assembly.tick(dt);
    stepSeq(dt);
    stepLamp(dt);
    if (AF.Manual) AF.Manual.tick(dt);
    if (carryId) {
      var cp = AF.Assembly && AF.Assembly.get(carryId);
      if (!cp || !cp.path) { HAND.off(); carryId = null; }
    }
    sim.tick(dt);
    if (AF.Learn) AF.Learn.tick(sim, dt);
    vfx.update(dt, sim);

    // 火柴的火焰
    matchFlame.visible = matchLit;
    if (matchLit) {
      var mj = 1 + 0.08 * Math.sin(worldClock * 23.0) + 0.04 * Math.sin(worldClock * 41.0);
      matchFlame.scale.set(1, mj, 1);
    }

    if (AF.Sound) {
      var b = Math.max(sim.boil, sim.preBoil * 0.5);
      if (b > 0.12) {
        soundBubble -= dt;
        if (soundBubble <= 0) { AF.Sound.bubble(0.03 + 0.03 * b); soundBubble = 0.22 + Math.random() * 0.45; }
      }
    }
  }

  refreshHint();
  syncButtons();

  /* 调试/截图：?view=xxx&auto=1&t=8（秒）确定性快进 */
  var PLAN = [
    { k: "pour", done: function () { return sim.water >= 39.9; } },
    { k: "lamp", v: true, done: function () { return sim.lampOn; } },
    { k: "fill", done: function () { return sim.dropperLevel > 0.95; } },
    { k: "drop", v: 6, ready: function () { return sim.boil >= 0.6; }, done: function () { return sim.drops >= 5; } },
    { k: "cap", ready: function () { return sim.colloid >= 0.95; }, done: function () { return !sim.lampOn && sim.capped; } },
    { k: "move", done: function () { return sim.beakerOnBench; } },
    { k: "laser", v: "colloid", done: function () { return sim.seen.colloid; } },
    { k: "laser", v: "nacl", done: function () { return sim.seen.nacl; } },
    { k: "laser", v: "cuso4", done: function () { return sim.seen.cuso4; } },
    { k: "laser", v: "water", done: function () { return sim.seen.water; } }
  ];

  function autoRun(limit) {
    var wasSilent = AF.Modes ? AF.Modes.silent : false;
    if (AF.Modes) AF.Modes.silent = true;
    var i = 0, now = 0, extra = -1, dt = 1 / 60;
    while (now < limit) {
      if (i >= PLAN.length) {
        if (extra < 0) extra = now + 2.5;
        if (now >= extra) break;
      } else {
        var p = PLAN[i];
        if (p.done()) { i++; continue; }
        if (!seq && !lampSeq && !(AF.Assembly && AF.Assembly.isBusy()) &&
            (!p.ready || p.ready())) {
          AF.app.act(p.k, p.v);
        }
      }
      stepWorld(dt); now += dt;
      if (AF.Modes) AF.Modes.update();
    }
    if (AF.Modes) AF.Modes.silent = wasSilent;
    UI.update(sim);
    refreshHint();
    syncButtons();
  }
  AF.app.autoRun = autoRun;

  (function () {
    var q = new URLSearchParams(location.search);
    if (q.get("hand") === "0") AF.app.useHand = false;
    if (q.get("view") && VIEWS[q.get("view")]) jumpTo(VIEWS[q.get("view")]);
    if (q.get("init") && AF.Assembly) {
      AF.Assembly.initial = q.get("init");
      reset();
      syncSeg();
      if (!AF.Assembly.isComplete()) jumpTo(VIEWS.parts);
    }
    if (q.get("mode")) AF.Modes.setMode(q.get("mode"));
    if (q.get("labels") === "0") { optLabels.checked = false; labelBox.style.display = "none"; }
    if (q.get("auto")) autoRun(Number(q.get("t") || 1e9));
    if (q.get("click")) {
      var xy = q.get("click").split(",").map(Number);
      setTimeout(function () { onClick(xy[0], xy[1]); }, 350);
    }
    if (q.get("dbl")) {
      var dxy = q.get("dbl").split(",").map(Number);
      setTimeout(function () { onDblClick(dxy[0], dxy[1]); }, 400);
    }
    if (q.get("dbg")) {
      var el = document.createElement("div");
      el.style.cssText = "position:fixed;left:10px;bottom:10px;z-index:999;color:#7f7;font:12px/1.5 monospace;background:rgba(0,0,0,.82);padding:8px 10px;border-radius:6px;white-space:pre;pointer-events:none";
      document.body.appendChild(el);
      AF.dbgEl = el;
    }
    if (q.get("outline") && AF.Assembly) {
      AF.Assembly.parts.forEach(function (p) {
        if (!p.obj) return;
        var bx = new THREE.Box3().setFromObject(p.obj);
        var hlp = new THREE.Box3Helper(bx, 0x00ff88);
        hlp.material.depthTest = false;
        scene.add(hlp);
      });
    }
    if (q.get("stats")) statsOn(true);
    if (q.get("demo")) {
      AF.Demo.start({ noSound: true });
      var at = Number(q.get("at") || 0);
      if (at > 0) {
        var frames = Math.round(at * 60);
        for (var i = 0; i < frames; i++) {
          AF.Demo.tick(1 / 60, goal);
          if (AF.Hand && AF.Hand.tick) AF.Hand.tick(1 / 60);
          stepWorld(1 / 60);
          stepCamera(1 / 60);
        }
      }
    }
    if (q.get("submit")) setTimeout(function () { AF.Modes.submit(); }, 420);
    if (q.get("answer")) setTimeout(function () { AF.Modes.answerKey(q.get("answer")); }, 600);
    if (q.get("refr") === "0") AF.refr.amount.value = 0;
    if (q.get("post") === "0" && AF.Post) AF.Post.enabled = false;
  })();

  function draw() {
    /* 背景通道 → 供玻璃做屏幕空间折射（先画通道，再画主画面，无延迟） */
    if (AF.refr.amount.value > 0.001) {
      var k;
      for (k = 0; k < HIDE.length; k++) { hideWas[k] = HIDE[k].visible; HIDE[k].visible = false; }
      // 手不进折射背景：否则每件玻璃里都会多出一份被挪歪的手影
      var handWas = false;
      if (AF.Hand && AF.Hand.root) { handWas = AF.Hand.root.visible; AF.Hand.root.visible = false; }
      renderer.setRenderTarget(bgTarget);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      if (AF.Hand && AF.Hand.root) AF.Hand.root.visible = handWas;
      for (k = 0; k < HIDE.length; k++) HIDE[k].visible = hideWas[k];
    }

    if (AF.Post) AF.Post.render(scene, camera);
    else renderer.render(scene, camera);
  }

  function frame() {
    requestAnimationFrame(frame);
    var raw = Math.min(clock.getDelta(), 0.06);
    var dt = raw * (AF.Speed ? AF.Speed.value : 1);

    // 倍速时把一帧拆成几个小步：stepWorld 内部按 0.05 s 封顶，
    // 不拆的话 2× 以上会被悄悄削掉，实际倍速低于面板上写的数字。
    var n = Math.max(1, Math.ceil(dt / 0.05));
    for (var i = 0; i < n; i++) stepWorld(dt / n);
    if (AF.Modes) AF.Modes.update();

    /* 悬停 */
    if (hoverDirty && !drag.active) {
      hoverDirty = false;
      hoverId = pickAct(hoverX, hoverY);
      var md = hoverId && AF.Manual && AF.Manual.get(hoverId);
      var movable = !!(hoverId && DRAGGABLE[hoverId] &&
        AF.Assembly.get(hoverId) && !AF.Assembly.get(hoverId).placed);
      var canDrag = movable || !!(md && (!md.enabled || md.enabled()));
      canvas.classList.toggle("pointing", !!hoverId);
      canvas.classList.toggle("movable", canDrag);
      if (hoverId) {
        var tag = NAME[hoverId] || "";
        if (tag) tag += canDrag ? " · 按住拖动" : " · 双击查看";
        UI.tag(hoverX, hoverY, tag);
      } else UI.tag(0, 0, null);
    }

    if (AF.dbgEl && AF.Assembly) {
      AF.dbgEl.textContent = AF.Assembly.parts.map(function (p) {
        var b = new THREE.Box3().setFromObject(p.obj);
        return p.id + (p.placed ? " [placed]" : " [bench] ") +
          " p=" + p.obj.position.toArray().map(function (nn) { return nn.toFixed(1); }).join(",") +
          "\n   bbox y " + b.min.y.toFixed(1) + ".." + b.max.y.toFixed(1) +
          "  x " + b.min.x.toFixed(1) + ".." + b.max.x.toFixed(1);
      }).join("\n");
    }

    if (AF.Hand && AF.Hand.tick) AF.Hand.tick(dt);
    if (AF.Demo && AF.Demo.active) AF.Demo.tick(raw, goal);
    stepCamera(raw);
    if (optLabels.checked) updateLabels();

    uiTick += raw;
    if (uiTick > 0.08) {
      uiTick = 0;
      UI.update(sim);
      syncButtons();
      refreshHint();
      if (AF.Params) AF.Params.tick();
      if (AF.Learn) AF.Learn.paint();
    }

    /* 背景通道 → 供玻璃做屏幕空间折射（先画通道，再画主画面，无延迟） */
    draw();

    if (STATS.on) {
      STATS.frames++;
      STATS.acc += raw;
      if (STATS.frames >= 6) {
        var f = STATS.frames;
        var a = Math.max(1e-3, STATS.acc);
        statsPaint(Math.round(f / a), (a / f) * 1000);
        STATS.frames = 0; STATS.acc = 0;
      }
    }
  }

  /* -------------------------------------------------------------- 机械自检
     AF.audit() 返回的是"画面一定不对"的硬伤清单，必须是 []。
     AF.auditLayout() 按三轴包围盒判器材是否打架，必须是 []。 */
  AF.audit = function () {
    var bad = [];
    var refrUsers = (AF.refr && AF.refr.users) || [];
    var seenMat = {};

    scene.traverse(function (o) {
      if (!o.isMesh || !o.visible) return;
      var m = o.material;
      if (!m || m.visible === false) return;

      // 缺法线 → 菲涅尔项 normalize(0)=NaN，玻璃整片变灰膜
      if (o.geometry && !o.geometry.attributes.normal) {
        bad.push("缺法线: " + (o.name || o.geometry.type));
      }

      // 玻璃/液体必须走预乘混合，且 diffuse 近黑
      if (refrUsers.indexOf(m) >= 0) {
        if (!seenMat[m.uuid]) {
          seenMat[m.uuid] = true;
          if (m.blending !== THREE.CustomBlending || m.blendSrc !== THREE.OneFactor ||
              m.blendDst !== THREE.OneMinusSrcAlphaFactor) {
            bad.push("玻璃未走预乘混合: " + m.type);
          }
          var mx = Math.max(m.color.r, m.color.g, m.color.b);
          if (mx > 0.02) bad.push("玻璃 diffuse 不是近黑: " + m.type + " max=" + mx.toFixed(3));
          if (m.clearcoat > 0.5) bad.push("clearcoat 过高: " + m.clearcoat);
        }
      }

      // 不发光的纯色半透明壳：只能是气体（走 makeGasMaterial）
      if (m.isMeshBasicMaterial && m.transparent && m.colorWrite !== false && !o.userData.okUnlit) {
        var isGas = !!(m.userData && m.userData.gasU);
        if (!isGas && !m.map && m.blending !== THREE.AdditiveBlending && m.opacity > 0.02) {
          bad.push("纯色填充壳: " + (o.name || o.geometry.type) + " alpha=" + m.opacity.toFixed(3));
        }
      }
    });

    // 颜色超过 1.0：一定是漏了 AF.lin()
    scene.traverse(function (o) {
      if (!o.isMesh || !o.material || !o.material.color) return;
      var c = o.material.color;
      if (Math.max(c.r, c.g, c.b) > 1.001) {
        bad.push("颜色超过 1.0: " + (o.name || o.geometry.type) + " —— 检查是否漏了 AF.lin()");
      }
    });

    // 离屏缓冲的尺寸与 MSAA
    if (AF.Post && AF.Post.debugTargets) {
      var t = AF.Post.debugTargets();
      var pr = renderer.getPixelRatio() || 1;
      var cv = renderer.domElement;
      if (t.scene) {
        if (t.scene.width < Math.floor(cv.clientWidth * pr) - 2) {
          bad.push("rtScene 尺寸 " + t.scene.width + "×" + t.scene.height + " 小于 CSS×DPR");
        }
        if (renderer.capabilities.isWebGL2 && t.scene.samples < 2) {
          bad.push("rtScene.samples = " + t.scene.samples + " —— 渲进离屏缓冲后 MSAA 失效");
        }
      }
    }

    // 单文件：不允许任何外部请求
    var reqs = performance.getEntriesByType("resource") || [];
    for (var i = 0; i < reqs.length; i++) {
      var n = reqs[i].name || "";
      if (!/^(data:|blob:)/.test(n)) bad.push("外部请求: " + n.slice(0, 120));
    }
    return bad;
  };

  AF.auditLayout = function (opt) {
    opt = opt || {};
    var L = AF.app && AF.app.lab;
    if (!L) return ["AF.app.lab 不存在"];
    // 物理上本来就该挨着 / 叠着的组合
    var allow = opt.allow || [
      ["gauze", "stand.ring"], ["prep", "gauze"], ["prep", "stand.ring"],
      ["lamp", "stand.base"], ["lamp", "lampCap"], ["gauze", "stand.base"],
      ["lamp", "gauze"]
    ];
    var skipKeys = (opt.skip || ["root", "stand"]).concat(opt.extra || []);
    var parts = opt.parts || { stand: ["base", "rod", "ring"] };
    var skip = {};
    allow.forEach(function (p) { skip[p[0] + "|" + p[1]] = 1; skip[p[1] + "|" + p[0]] = 1; });
    skipKeys.forEach(function (k) { skip[k + "|" + k] = 1; });
    scene.updateMatrixWorld();
    function realBox(root) {
      var b = new THREE.Box3();
      (function walk(o) {
        if (!o.visible) return;
        if (o.isMesh && o.geometry && !o.isInstancedMesh && !o.userData.pick) {
          var m = o.material;
          if (m && m.visible !== false) {
            if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
            b.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld));
          }
        }
        for (var i = 0; i < o.children.length; i++) walk(o.children[i]);
      })(root);
      return b;
    }
    var box = {}, grp = {};
    Object.keys(L).forEach(function (k) {
      var o = L[k];
      if (!o || !o.isObject3D) return;
      if (skipKeys.indexOf(k) >= 0) {
        var want = parts[k];
        if (!want) return;
        o.traverse(function (c) {
          if (!c.isMesh || want.indexOf(c.userData.auditPart) < 0) return;
          var pb = realBox(c);
          if (isFinite(pb.min.x) && isFinite(pb.max.x)) {
            box[k + "." + c.userData.auditPart] = pb;
            grp[k + "." + c.userData.auditPart] = k;
          }
        });
        return;
      }
      var b = realBox(o);
      if (!isFinite(b.min.x) || !isFinite(b.max.x)) return;
      box[k] = b;
      grp[k] = k;
    });
    var keys = Object.keys(box), bad = [];
    for (var i = 0; i < keys.length; i++) {
      for (var j = i + 1; j < keys.length; j++) {
        var a = keys[i], b = keys[j];
        if (skip[a + "|" + b]) continue;
        if (grp[a] === grp[b]) continue;
        if (box[a].intersectsBox(box[b])) {
          bad.push(a + " ~ " + b +
            "  x[" + box[a].min.x.toFixed(1) + "," + box[a].max.x.toFixed(1) + "] vs [" +
            box[b].min.x.toFixed(1) + "," + box[b].max.x.toFixed(1) + "]" +
            "  y[" + box[a].min.y.toFixed(1) + "," + box[a].max.y.toFixed(1) + "] vs [" +
            box[b].min.y.toFixed(1) + "," + box[b].max.y.toFixed(1) + "]" +
            "  z[" + box[a].min.z.toFixed(1) + "," + box[a].max.z.toFixed(1) + "] vs [" +
            box[b].min.z.toFixed(1) + "," + box[b].max.z.toFixed(1) + "]");
        }
      }
    }
    return bad;
  };

  /* ------------------------------------------------- 无头验证的调试接口 */
  window.__af = {
    AF: AF, sim: sim, vfx: vfx, lab: lab, scene: scene, camera: camera,
    audit: AF.audit, auditLayout: AF.auditLayout,
    renderer: renderer, goal: goal, cam: cam, VIEWS: VIEWS, labels: LABELS,
    setView: function (n) { if (VIEWS[n]) jumpTo(VIEWS[n]); },
    // 无头环境里 rAF 只有 0.1–2 fps，截图前必须自己把相机钉死并立刻画一帧
    renderNow: function () { applyCamera(); if (optLabels.checked) updateLabels(); draw(); },
    act: function (k, v) { return AF.app.act(k, v); },
    reset: function () { reset(); },
    advance: function (secs) {
      var n = Math.round(secs * 60);
      for (var i = 0; i < n; i++) {
        stepWorld(1 / 60);
        if (AF.Hand && AF.Hand.tick) AF.Hand.tick(1 / 60);
      }
      if (AF.Modes) AF.Modes.update();
      UI.update(sim); refreshHint(); syncButtons();
    },
    tick: function (raw, n) {
      for (var i = 0; i < (n || 1); i++) {
        var dt = raw * (AF.Speed ? AF.Speed.value : 1);
        var m = Math.max(1, Math.ceil(dt / 0.05));
        for (var j = 0; j < m; j++) stepWorld(dt / m);
        if (AF.Modes) AF.Modes.update();
        if (AF.Hand && AF.Hand.tick) AF.Hand.tick(dt);
        stepCamera(raw);
      }
      UI.update(sim); refreshHint(); syncButtons();
    },
    demoRun: function (maxSecs) {
      if (!AF.Demo.isActive()) AF.Demo.start({ noSound: true });
      var shots = AF.Demo.shotCount ? AF.Demo.shotCount() : 0;
      var t = 0;
      while (t < maxSecs && AF.Demo.isActive()) {
        AF.Demo.tick(1 / 60, goal);
        if (AF.Hand && AF.Hand.tick) AF.Hand.tick(1 / 60);
        stepWorld(1 / 60);
        stepCamera(1 / 60);
        t += 1 / 60;
      }
      UI.update(sim); refreshHint(); syncButtons();
      return { active: AF.Demo.isActive(), idx: AF.Demo.idx, shots: shots };
    },
    bench: function (n) {
      // n = 0：装好的装置；1：全部拆在台面上（只留铁架台）
      AF.Assembly.initial = n ? "empty" : "assembled";
      reset();
      AF.Assembly.setInitial(AF.Assembly.initial);
      syncCapOn();
      lab.lampCap.position.copy(capOn);
      syncSeg();
    },
    bbox: function (name) {
      var o = lab[name];
      if (!o) return null;
      var b = new THREE.Box3().setFromObject(o);
      return { min: b.min.toArray().map(function (v) { return +v.toFixed(2); }),
               max: b.max.toArray().map(function (v) { return +v.toFixed(2); }) };
    },
    stats: function (on) { statsOn(on); },
    state: function () {
      return {
        phase: sim.phase, T: +sim.T.toFixed(1), water: +sim.water.toFixed(2),
        drops: sim.drops, colloid: +sim.colloid.toFixed(3), floc: +sim.floc.toFixed(3),
        lamp: sim.lampOn, capped: sim.capped, boil: +sim.boil.toFixed(2),
        onBench: sim.beakerOnBench, laser: sim.laserOn, target: sim.laserTarget,
        seen: JSON.parse(JSON.stringify(sim.seen)), stir: +sim.stir.toFixed(2),
        overheat: +sim.overheat.toFixed(1), dripCold: sim.dripCold, moveHot: sim.moveHot,
        dropper: +sim.dropperLevel.toFixed(2), capOnLamp: capOnLamp,
        seq: seq ? seq.kind : null, lampSeq: !!lampSeq,
        hand: !!(AF.Hand && AF.Hand.root && AF.Hand.root.visible),
        asm: AF.Assembly ? AF.Assembly.isComplete() : true
      };
    }
  };

  frame();
})();
