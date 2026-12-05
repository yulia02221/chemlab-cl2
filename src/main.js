/* main.js — 场景、相机、交互、主循环（氯气的实验室制备与性质验证） */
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
  vfx.buildRow2(scene, M, lab);
  var sim = new AF.Sim();

  /* ------------------------------------------------ 背景通道（玻璃折射） */
  // three.js 的 transmission 会把所有透明/透射物体排除在背景之外，
  // 瓶内的导管、活塞会整根消失。这里改为自建通道：只隐藏玻璃器皿本身，
  // 其余物体（含瓶内透明件与液体）全部渲染进去，再在玻璃着色器里做屏幕空间采样。
  var bgSize = new THREE.Vector2();
  var bgTarget = new THREE.WebGLRenderTarget(720, 450, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
    depthBuffer: true,
    stencilBuffer: false
  });
  bgTarget.texture.encoding = THREE.sRGBEncoding;
  AF.refr.tex.value = bgTarget.texture;
  AF.refr.amount.value = 0.38;   // 屏幕空间折射：0=关，0.35~0.45 是甜点；?refr=0 可关闭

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
  // 代理体挂在被拾取的物体下面，物体一动代理跟着走（拖拽、倒药、装配都跟得上）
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

  // 铁架台
  addProxy(lab.stand, new THREE.CylinderGeometry(1.1, 1.1, 55, 10), G.rodX, 29.0, 0, "stand", 4);
  addProxy(lab.stand, new THREE.BoxGeometry(G.baseW, 2.2, G.baseD), G.baseCX, 1.1, 0, "stand", 6);
  addProxy(lab.stand, new THREE.CylinderGeometry(5.6, 5.6, 0.9, 20), G.flaskX, H.ringY, 0, "stand", 7);
  addProxy(lab.stand, new THREE.BoxGeometry(11.5, 2.0, 2.0), (G.rodX + G.flaskX) / 2, H.clampY, 0, "stand", 5);

  // 圆底烧瓶（原点 = 球底）
  addProxy(lab.flask, new THREE.SphereGeometry(5.4, 14, 12), 0, AF.FLASK_BULB.CY, 0, "flask", 6);
  addProxy(lab.flask, new THREE.CylinderGeometry(1.5, 1.5, 7.0, 12), 0, 14.6, 0, "flask", 6);

  // 双孔橡胶塞
  addProxy(lab.stopper, new THREE.CylinderGeometry(1.7, 1.7, 3.0, 12), 0, 1.35, 0, "stopper", 3);

  // 分液漏斗（原点 = 下端尖口）+ 活塞手柄
  addProxy(lab.sep, new THREE.CylinderGeometry(3.3, 3.3, 14.5, 14), 0, 15.8, 0, "sep", 4);
  addProxy(lab.sep, new THREE.CylinderGeometry(0.9, 0.9, 9.2, 10), 0, 4.6, 0, "sep", 3);
  addProxy(lab.sep.userData.handle, new THREE.SphereGeometry(1.15, 10, 8), 0, 0, 0, "cock", 0);

  // 导气管（几何体用世界坐标，组原点在原点）
  addProxy(lab.delivery, new THREE.CylinderGeometry(0.7, 0.7, 7.6, 10), G.flaskX + 0.74, 31.1, 0, "delivery", 3);
  var dh = new THREE.CylinderGeometry(0.7, 0.7, 6.6, 10);
  dh.rotateZ(Math.PI / 2);
  addProxy(lab.delivery, dh, G.flaskX + 3.87, 34.8, 0, "delivery", 3);

  // 酒精灯 / 灯帽
  addProxy(lab.lamp, new THREE.CylinderGeometry(3.8, 3.8, 9.2, 16), 0, 4.6, 0, "lamp", 5);
  addProxy(lab.lampCap, new THREE.CylinderGeometry(1.8, 1.8, 2.2, 12), 0, 1.0, 0, "lampCap", 4);

  // 洗气瓶 / 集气瓶 / 性质验证瓶 / 烧杯 / 倒扣漏斗
  [lab.wash1, lab.wash2].forEach(function (o) {
    addProxy(o, new THREE.CylinderGeometry(3.7, 3.7, 13.4, 16), 0, 6.7, 0, o.userData.pick, 8);
  });
  [lab.collect, lab.prop].forEach(function (o) {
    addProxy(o, new THREE.CylinderGeometry(3.95, 3.95, 12.8, 16), 0, 6.4, 0, o.userData.pick, 8);
  });
  addProxy(lab.beaker, new THREE.CylinderGeometry(4.3, 4.3, 9.8, 16), 0, 4.9, 0, "beaker", 8);
  addProxy(lab.funnel, new THREE.CylinderGeometry(3.4, 3.4, 5.2, 16), 0, 2.6, 0, "funnel", 3);
  addProxy(lab.funnel, new THREE.CylinderGeometry(0.7, 0.7, 5.2, 10), 0, 7.2, 0, "funnel", 3);

  // 白纸板 / 表面皿
  addProxy(lab.card, new THREE.BoxGeometry(9.6, 11.6, 0.5), 0, 5.8, 0, "card", 7);
  addProxy(lab.dish, new THREE.CylinderGeometry(4.8, 4.8, 1.4, 18), 0, 0.7, 0, "dish", 6);

  // 试剂瓶（组已放大 1.25，代理用局部坐标）
  addProxy(lab.hcl, new THREE.CylinderGeometry(2.2, 2.2, 10.4, 14), 0, 5.2, 0, "hcl", 6);
  addProxy(lab.mno2, new THREE.CylinderGeometry(2.2, 2.2, 9.4, 14), 0, 4.7, 0, "mno2", 6);

  // 分液漏斗的磨口玻璃塞（几何已下移、绕 z 转 90° 平放）
  addProxy(lab.sepStopper, new THREE.SphereGeometry(1.25, 10, 8), 0, -1.1, 0, "sepStopper", 4);

  // 集气瓶三通侧口的橡胶帽
  addProxy(lab.collect.userData.cap, new THREE.SphereGeometry(0.85, 10, 8), 0, 0, 0, "ventcap", 0);

  // 试纸 / 布条：penalty 0，直接点它们时优先命中
  ["dry", "wet", "ki", "litmus", "full", "spare"].forEach(function (k) {
    var s = lab.strips[k];
    if (s) addProxy(s, new THREE.BoxGeometry(1.3, 4.7, 0.5), 0, 0, 0, s.userData.pick, 0);
  });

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

  // 决定"这一下按住的是谁"。手动器材常常被别的代理体压在后面：灯帽坐在灯身上，
  // 火柴搁在火柴盒旁。最前面那件不能操作时，往后找一件能拖的手动器材，
  // 否则学生指着灯帽按住，却什么也抓不起来。
  function pickAct(clientX, clientY) {
    var id = pick(clientX, clientY);
    if (id && AF.Manual && AF.Manual.get(id)) return id;
    if (id && DRAGGABLE[id]) {
      var ap = AF.Assembly.get(id);
      if (ap && !ap.placed) return id;          // 还没装到位的零件：优先拖它
    }
    var mid = pickFrom(clientX, clientY, function (pid) {
      return !!(AF.Manual && AF.Manual.get(pid));
    });
    return mid || id;
  }

  var NAME = {
    stand: "铁架台", flask: "圆底烧瓶", stopper: "双孔橡胶塞", sep: "分液漏斗",
    cock: "分液漏斗活塞", delivery: "导气管", lamp: "酒精灯", lampCap: "酒精灯帽",
    wash1: "洗气瓶①（饱和食盐水）", wash2: "洗气瓶②（浓硫酸）",
    collect: "集气瓶", prop: "性质验证瓶", beaker: "烧杯（NaOH 溶液）",
    funnel: "倒扣漏斗", card: "白纸板", dish: "表面皿", hcl: "浓盐酸", mno2: "二氧化锰",
    sepStopper: "分液漏斗玻璃塞", ventcap: "三通侧口橡胶帽",
    "strip-dry": "干燥有色布条", "strip-wet": "湿润有色布条",
    "strip-ki": "湿润淀粉-KI 试纸", "strip-litmus": "湿润蓝色石蕊试纸",
    fulltest: "验满用淀粉-KI 试纸", spare: "备用石蕊试纸",
    "burn-na": "集气瓶（钠燃烧用）", "burn-cu": "集气瓶（铜丝燃烧用）",
    "burn-fe": "集气瓶（铁丝燃烧用）", h2bottle: "集气瓶（氢气燃烧用）",
    h2src: "氢气发生装置", "tube-nacl": "试管（NaCl 溶液）",
    "tube-agno3": "试管（AgNO₃ 溶液）", dropper: "胶头滴管", rack: "试管架",
    ministand: "小铁架台", "spoon-na": "燃烧匙（钠）", "spoon-cu": "燃烧匙（铜丝）",
    "spoon-fe": "燃烧匙（铁丝）", water: "烧杯（蒸馏水）", "dish-na": "表面皿（煤油中的钠）"
  };
  // 拾取 id → 说明卡 id
  var INFO_OF = { cock: "sep", sepStopper: "sep", ventcap: "collect", lampCap: "lampCap" };

  /* -------------------------------------------------------------- labels */
  var LABELS = [
    { id: "stand",    text: "铁架台",               a: [-60.0, 44.0, 0],  side: "left",  dy: 0 },
    { id: "sep",      text: "分液漏斗",             a: [-52.5, 45.0, 0],  side: "left",  dy: 0 },
    { id: "flask",    text: "圆底烧瓶",             a: [-53.0, 21.0, 0],  side: "left",  dy: 0 },
    { id: "lamp",     text: "酒精灯",               a: [-51.5, 5.5, 0],   side: "left",  dy: 0 },
    { id: "delivery", text: "导气管",               a: [-40.5, 36.4, 0],  side: "right", dy: -6 },
    { id: "wash1",    text: "洗气瓶①", sub: "饱和食盐水", a: [-24.5, 17.2, 0],  side: "right", dy: -4 },
    { id: "wash2",    text: "洗气瓶②", sub: "浓硫酸",     a: [-5.5, 17.2, 0],   side: "right", dy: -4 },
    { id: "collect",  text: "集气瓶",                   a: [13.5, 17.2, 0],   side: "right", dy: -4 },
    { id: "prop",     text: "性质验证瓶",               a: [32.5, 17.2, 0],   side: "right", dy: -4 },
    { id: "beaker",   text: "NaOH 溶液",            a: [45.6, 12.6, 0],   side: "left",  dy: 0 },
    { id: "hcl",      text: "浓盐酸",               a: [-16.0, 14.6, 13], side: "right", dy: 0 },
    { id: "mno2",     text: "二氧化锰",             a: [3.0, 13.4, 13],   side: "right", dy: 0 },
    { id: "dish",     text: "表面皿",               a: [33.6, 1.6, 16],   side: "right", dy: 0 },
    { id: "r2na",     text: "钠燃烧",               a: [-42.5, 33.0, -22], side: "right", dy: 0 },
    { id: "r2cu",     text: "铜丝燃烧",             a: [-25.5, 33.0, -22], side: "right", dy: 0 },
    { id: "r2fe",     text: "铁丝燃烧",             a: [-8.5, 33.0, -22],  side: "right", dy: 0 },
    { id: "r2h2",     text: "氢气燃烧",             a: [8.5, 38.5, -22],   side: "right", dy: 0 },
    { id: "r2src",    text: "氢气发生装置",         a: [28.5, 19.0, -22],  side: "right", dy: 0 },
    { id: "r2ion",    text: "氯离子检验",           a: [42.5, 33.0, -22],  side: "right", dy: 0 }
  ];
  var LABEL_BIND = {
    stand: lab.stand, flask: lab.flask, sep: lab.sep, lamp: lab.lamp,
    delivery: lab.delivery, wash1: lab.wash1, wash2: lab.wash2,
    collect: lab.collect, prop: lab.prop, beaker: lab.beaker,
    hcl: lab.hcl, mno2: lab.mno2, dish: lab.dish
  };
  var labelBox = $("labels");
  var labelEls = LABELS.map(function (L) {
    var d = document.createElement("div");
    d.className = "lab";
    d.innerHTML = "<i></i><span>" + L.text +
      (L.sub ? "<em>" + L.sub + "</em>" : "") + "</span>";
    if (L.side === "left") {
      d.style.flexDirection = "row-reverse";
      d.style.transform = "translate(-100%, -50%)";
    } else {
      d.style.transform = "translate(0, -50%)";
    }
    labelBox.appendChild(d);
    return d;
  });
  var LABEL_OBJ = {};
  Object.keys(LABEL_BIND).forEach(function (k) {
    var o = LABEL_BIND[k];
    if (o) LABEL_OBJ[k] = { obj: o, home: o.position.clone() };
  });
  var _v = new THREE.Vector3();
  var _v2 = new THREE.Vector3();

  var LABEL_BLOCK = [];
  function measureBlocks() {
    LABEL_BLOCK = [];
    ["rail-right", "rail-left", "actions", "info"].forEach(function (id) {
      var e = document.getElementById(id);
      if (!e) return;
      var r = e.getBoundingClientRect();
      if (r.width > 2 && r.height > 2) LABEL_BLOCK.push(r);
    });
  }

  function updateLabels() {
    var w = window.innerWidth, h = window.innerHeight;
    for (var i = 0; i < LABELS.length; i++) {
      var L = LABELS[i], el = labelEls[i];
      var ax = L.a[0], ay = L.a[1], az = L.a[2];
      var lo = LABEL_OBJ[L.id];
      if (lo) {                                  // 物体移动多少，标注跟多少
        ax += lo.obj.position.x - lo.home.x;
        ay += lo.obj.position.y - lo.home.y;
        az += lo.obj.position.z - lo.home.z;
      }
      if (AF.Assembly) {
        var pr = AF.Assembly.get(L.id);
        if (pr && !pr.placed && pr.obj) {         // 还在台面上：标在零件上方
          var bb = new THREE.Box3().setFromObject(pr.obj);
          bb.getCenter(_v2);
          ax = _v2.x; ay = bb.max.y + 1.4; az = _v2.z;
        }
      }
      _v.set(ax, ay, az).project(camera);
      if (_v.z > 1) { el.style.display = "none"; continue; }
      var px = (_v.x * 0.5 + 0.5) * w, py = (-_v.y * 0.5 + 0.5) * h + L.dy;
      var lw = L.text.length * 10.8 + 12;
      var x0 = L.side === "left" ? px - lw : px, x1 = L.side === "left" ? px : px + lw;
      var blocked = false;
      for (var b = 0; b < LABEL_BLOCK.length; b++) {
        var R = LABEL_BLOCK[b];
        if (x1 > R.left - 6 && x0 < R.right + 6 && py > R.top - 6 && py < R.bottom + 6) { blocked = true; break; }
      }
      if (blocked) { el.style.display = "none"; continue; }
      el.style.display = "";
      el.style.left = px + "px";
      el.style.top = py + "px";
    }
  }

  /* -------------------------------------------------------------- camera */
  var VIEWS = {
    overview: { az: 0, pol: 1.30, dist: 140, tx: -4, ty: 23, tz: 0 },
    parts:    { az: 0, pol: 1.12, dist: 158, tx: -4, ty: 16, tz: 10 },
    flask:    { az: 0.20, pol: 1.34, dist: 100, tx: -44, ty: 26, tz: 0 },
    collect:  { az: 0.10, pol: 1.34, dist: 60, tx: 13, ty: 9, tz: 0 },
    prop:     { az: -0.06, pol: 1.34, dist: 60, tx: 31, ty: 9, tz: 0 },
    tail:     { az: -0.18, pol: 1.34, dist: 58, tx: 49, ty: 7, tz: 0 },
    row2:     { az: 0, pol: 1.22, dist: 122, tx: 0, ty: 22, tz: -20 }
  };
  var cam = { az: 0, pol: 1.30, dist: 140, tx: 8, ty: 23, tz: 0 };
  var goal = { az: 0, pol: 1.30, dist: 140, tx: 8, ty: 23, tz: 0 };

  if (AF.Assembly) AF.Assembly.init(lab);

  // 视角记忆：拖到自己想要的角度，下次打开保持不变（只在装置已搭好时用）
  var CAM_KEY = "af-cam-cl2";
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
    if (e.button === 0 && !e.shiftKey && !pour.active) {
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
          if (res === "need:flask") AF.toast("先把圆底烧瓶放到石棉网上");
          else if (res === "need:stopper") AF.toast("先塞上双孔橡胶塞");
          else if (res === "need:beaker") AF.toast("先放好尾气吸收的烧杯");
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
  // 只是点了一下（没拖动）就提示学生"按住拖动"，免得以为坏了。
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

  /* ------------------------------------------------------------ 倒药动作 */
  function seg(t, a, b) {
    var k = AF.clamp((t - a) / (b - a), 0, 1);
    return k * k * (3 - 2 * k);
  }

  var LIFT_IDS = ["stopper", "sep", "delivery"];
  var LIFT_H = 15;

  /* ---------------------------------------------------------------- 手 */
  // 每种操作一种握法：握瓶（wrap）、捏试纸/火柴（pinch）、拧旋塞（key）
  var V3 = THREE.Vector3;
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

  var HAND = {
    on: function () { return !!(AF.Hand && AF.app.useHand && AF.Hand.isReady()); },
    // 通用：抓住一件立着的器材（手心贴器材右侧，小臂从右前方伸过来）
    part: function (obj, hold) {
      if (!HAND.on()) return;
      obj.updateMatrixWorld(true);
      var inv = new THREE.Matrix4().copy(obj.matrixWorld).invert();
      var c = new THREE.Box3().setFromObject(obj).getCenter(new V3()).applyMatrix4(inv);
      AF.Hand.grip({
        obj: obj, center: c,
        axis: new V3(0, -1, 0),
        side: new V3(1, 0, 0).transformDirection(inv),
        forearm: new V3(0.7, 0, 0.71),
        radius: obj.userData.radius || 2.2,
        profile: "wrap",
        hold: hold === undefined ? 1e9 : hold
      });
    },
    // 握试剂瓶：拇指在瓶口一侧，四指从下面兜上来
    bottle: function (b) {
      if (!HAND.on()) return;
      AF.Hand.grip({
        obj: b, center: new V3(0, 3.9, 0),
        axis: new V3(0, -1, 0),
        forearm: new V3(0.7, 0, 0.71),
        radius: 2.81, profile: "wrap", hold: 1e9
      });
    },
    // 拧分液漏斗活塞：三指捏住手柄
    cock: function () {
      if (!HAND.on()) return;
      AF.Hand.grip({
        obj: lab.sep.userData.handle, center: new V3(0, 0, 0),
        axis: new V3(1, 0, 0),
        forearm: new V3(0.7, 0, 0.71),
        profile: "key", hold: 1.2
      });
    },
    // 捏试纸：拇指食指夹住上端，试纸垂在下面
    strip: function () {
      if (!HAND.on()) return;
      AF.Hand.grip({
        obj: lab.strips.full, center: new V3(0, 1.5, 0),
        axis: new V3(0, 0, 1),
        forearm: new V3(0.95, 0.3, 0),
        profile: "pinch", hold: 1e9
      });
    },
    // 捏灯帽
    cap: function () {
      if (!HAND.on()) return;
      AF.Hand.grip({
        obj: lab.lampCap, center: new V3(0, 0.95, 0),
        axis: new V3(0, -1, 0),
        side: new V3(1, 0, 0),
        forearm: new V3(0.7, 0, 0.71),
        radius: 1.62, profile: "wrap", hold: 1e9
      });
    },
    // 划火柴点灯芯
    match: function () {
      if (!HAND.on()) return;
      AF.Hand.grip({
        obj: lab.lamp, center: new V3(0, AF.LAMP_WICK_Y + 0.45, 0),
        axis: new V3(0, 1, 0),
        forearm: new V3(0.9, 0.12, 0.42),
        profile: "pinch",
        prop: matchProp, reach: new V3(0, 3.5, 0),
        hold: 0.9
      });
    },
    off: function () { if (AF.Hand && AF.Hand.release) AF.Hand.release(); }
  };

  var POUR = {
    hcl: {
      obj: lab.hcl, guard: "hcl", lift: false, powder: false, fireAt: 1.9,
      pose: { x: -36.0, y: 58.5, z: 0.0, rz: 1.85 },
      from: new THREE.Vector3(-45.9, 53.0, 0),
      to: new THREE.Vector3(-48.24, 51.7, 0),
      sim: function () { return sim.pourHCl(); }
    },
    mno2: {
      obj: lab.mno2, guard: "mno2", lift: true, powder: true, fireAt: 2.0,
      pose: { x: -33.0, y: 40.5, z: 0.0, rz: 1.85 },
      from: new THREE.Vector3(-44.0, 36.2, 0),
      to: new THREE.Vector3(-47.5, 31.4, 0),
      sim: function () { return sim.addMnO2(); }
    }
  };

  // 试剂瓶的磨口塞：倒药时取下来放在台面上，倒完再塞回去
  var REAGENT = {};
  ["hcl", "mno2"].forEach(function (k) {
    var b = lab[k];
    var st = b.userData.glassStopper;
    var prof = b.userData.stopProf;
    var rest = new THREE.Mesh(st.geometry.clone(), M.groundStopper);
    rest.geometry.translate(0, -prof[0][1], 0);
    rest.scale.setScalar(1.25);
    rest.castShadow = true;
    rest.visible = false;
    rest.renderOrder = 31;
    lab.root.add(rest);
    var rmax = 0;
    prof.forEach(function (p) { if (p[0] > rmax) rmax = p[0]; });
    REAGENT[k] = {
      bottle: b, stopper: st, rest: rest,
      home: b.position.clone(), homeRot: b.rotation.clone(),
      stStart: new THREE.Vector3(b.position.x, prof[0][1] * 1.25, b.position.z),
      stRest: new THREE.Vector3(b.position.x + (k === "hcl" ? 4.4 : 5.6), rmax * 1.25, b.position.z + 1.3)
    };
  });

  var pour = { active: false, kind: "", t: 0, fired: false, snd: false, liftK: 0, cfg: null };

  function startPour(kind) {
    if (pour.active) return;
    if (leakSeq) { if (AF.toast) AF.toast("正在检查气密性，请稍候"); return; }
    if ((kind === "mno2" && sim.mno2Added) || (kind === "hcl" && sim.hclAdded)) return;
    var c = POUR[kind];
    if (AF.Modes && !AF.Modes.guard(c.guard)) return;
    liftK = 0;
    pour.active = true; pour.kind = kind; pour.cfg = c;
    pour.t = 0; pour.fired = false; pour.snd = false; pour.liftK = 0;
    AF.UI.hideInfo();
    if (HAND.on()) HAND.bottle(c.obj);
    if (AF.Sound) AF.Sound.clink(0.07);
    refreshHint();
  }

  function endPour() {
    var R = REAGENT[pour.kind];
    pour.active = false;
    pour.liftK = 0;
    if (R) {
      R.bottle.position.copy(R.home);
      R.bottle.rotation.copy(R.homeRot);
      R.rest.visible = false;
      R.stopper.visible = true;
    }
    LIFT_IDS.forEach(function (id) {
      var p = AF.Assembly && AF.Assembly.get(id);
      if (p) { p.obj.position.copy(p.pos); p.obj.rotation.copy(p.rot); }
    });
    if (AF.Assembly) AF.Assembly._hoseDirty = true;
    vfx.setStream(null);
    if (AF.Sound) AF.Sound.stopPour();
    HAND.off();
  }

  function stepPour(dt) {
    if (!pour.active) return;
    var c = pour.cfg, R = REAGENT[pour.kind];
    pour.t += dt;
    var t = pour.t;

    // 瓶塞：取出 → 放到台面；倒完 → 塞回瓶口
    var ks = seg(t, 0.0, 0.75) * (1 - seg(t, 3.75, 4.5));
    R.rest.visible = ks > 0.001;
    R.stopper.visible = ks <= 0.001;
    R.rest.position.lerpVectors(R.stStart, R.stRest, ks);
    R.rest.position.y += Math.sin(Math.PI * ks) * 3.2;
    R.rest.rotation.z = (Math.PI / 2) * ks;

    // 瓶子：移到倒药位置 → 倒 → 回去
    var kb = seg(t, 0.6, 1.5) * (1 - seg(t, 3.0, 3.9));
    var b = R.bottle;
    b.position.set(
      AF.lerp(R.home.x, c.pose.x, kb),
      AF.lerp(R.home.y, c.pose.y, kb) + Math.sin(Math.PI * kb) * 2.6,
      AF.lerp(R.home.z, c.pose.z, kb));
    b.rotation.set(0, R.homeRot.y * (1 - kb), c.pose.rz * kb);

    // 加二氧化锰时，瓶口被塞子堵着，先把塞子连同分液漏斗、导气管一起抬起来
    var kl = c.lift ? seg(t, 0.0, 0.85) * (1 - seg(t, 3.6, 4.5)) : 0;
    LIFT_IDS.forEach(function (id) {
      var p = AF.Assembly.get(id);
      if (p) p.obj.position.y = p.pos.y + LIFT_H * kl;
    });
    pour.liftK = kl;

    // 液流 / 粉流
    if (t > 1.5 && t < 3.0) {
      vfx.stream.material = c.powder ? M.mno2 : vfx.streamMat;
      vfx.setStream(c.from, c.to);
      if (AF.Sound && !pour.snd) { AF.Sound.startPour(c.powder ? 0.05 : 0.10); pour.snd = true; }
    } else {
      vfx.setStream(null);
      if (pour.snd) { AF.Sound.stopPour(); pour.snd = false; }
    }

    if (!pour.fired && t >= c.fireAt) { pour.fired = true; c.sim(); }

    if (t >= 4.6) { endPour(); refreshHint(); }
  }

  /* ------------------------------------------------------- 酒精灯帽 / 灯 */
  // 灯灭时灯帽盖在灯芯上，点灯时先摘下来放到台面
  var capOff = lab.lampCap.position.clone();
  var capOn = new THREE.Vector3(lab.lamp.position.x, lab.lamp.position.y + 8.2, lab.lamp.position.z);
  var capWant = 0, capK = 0;
  var lampSeq = null;

  /* ------------------------------------------------------------ 检漏动作 */
  var leakSeq = null, leakRecorded = false, leakWas = false;

  function doLeak() {
    if (leakSeq || pour.active || lampSeq) return;
    if (AF.Modes && !AF.Modes.guard("leak")) return;
    leakRecorded = true;
    sim.setCock(false);
    sim.leakMode = true;          // 检漏时升温更快，不必等太久
    capWant = 1;
    sim.setLamp(true);
    leakSeq = { phase: 1, t: 0 };
    if (AF.Sound) AF.Sound.click();
    refreshHint();
  }

  function endLeakHeat() {
    if (!leakSeq || leakSeq.phase !== 1) return;
    capWant = 0;
    sim.setLamp(false);
    leakSeq.phase = 2; leakSeq.t = 0;
    refreshHint();
  }

  function cancelLeak() {
    if (!leakSeq) return;
    if (leakSeq.phase === 1 && sim.lampOn) { capWant = 0; sim.setLamp(false); }
    leakSeq = null;
  }

  function stepLeak(dt) {
    if (!leakSeq) return;
    leakSeq.t += dt;
    if (leakSeq.phase === 1) {
      // 演示要自己决定什么时候熄灯（讲到"停止加热"那一刻），所以此时不自动收尾
      if (AF.app.leakHold ? leakSeq.t > 90 : sim.leakBubbles > 0.85 || leakSeq.t > 9) endLeakHeat();
    } else if (sim.leakChecked || leakSeq.t > 6) {
      leakSeq = null;
      if (AF.Sound) AF.Sound.clink(0.06);
      refreshHint();
    }
  }

  // 手动「点灯微热 → 熄灯」也算完成检漏，同样记一笔
  function watchLeak() {
    if (sim.leakChecked && !leakWas) {
      leakWas = true;
      if (!leakRecorded && AF.Modes && !AF.Modes.silent) AF.Modes.record("leak", true);
      leakRecorded = true;
    } else if (!sim.leakChecked) {
      leakWas = false;
    }
  }

  /* ------------------------------------------------------- 活塞 / 酒精灯 */
  function doCock(v) {
    if (pour.active) { if (AF.toast) AF.toast("正在加药品，请稍候"); return; }
    var want = v === undefined ? !sim.cockOpen : !!v;
    if (want === sim.cockOpen) return;
    if (AF.Modes && !AF.Modes.guard("cock")) return;
    cockManual = false;
    sim.setCock(want);
    HAND.cock();
    if (AF.Sound) AF.Sound.click();
    refreshHint();
  }

  // 点灯：先摘灯帽放到台面，再划火柴凑到灯芯上；熄灯：把灯帽盖回去
  function doLamp(v) {
    if (pour.active || lampSeq) return;
    if (leakSeq) { if (AF.toast) AF.toast("正在检查气密性，请稍候"); return; }
    var want = v === undefined ? !sim.lampOn : !!v;
    if (want === sim.lampOn) return;
    if (AF.Modes && !AF.Modes.guard("lamp")) return;
    // 学生可能已经把灯帽拿在手里了：演示这一步时从它当前的位置接着演
    capFree = false;
    capK = capOnLamp ? 0 : 1;
    capWant = want ? 1 : 0;
    capOnLamp = !want;
    lampSeq = { want: want, t: 0, stage: 0 };
    HAND.cap();
    if (AF.Sound) AF.Sound.click();
    refreshHint();
  }

  function stepLamp(dt) {
    if (!capFree) {
      capK = AF.damp(capK, capWant, 4.2, dt);
      var e = capK * capK * (3 - 2 * capK);
      lab.lampCap.position.lerpVectors(capOn, capOff, e);
      lab.lampCap.position.y += Math.sin(Math.PI * e) * 2.8;
    }

    if (!lampSeq) return;
    lampSeq.t += dt;
    if (lampSeq.stage === 0 && lampSeq.t >= 1.05) {
      if (!lampSeq.want) { sim.setLamp(false); HAND.off(); lampSeq = null; return; }
      lampSeq.stage = 1;
      HAND.match();
    }
    if (lampSeq.stage === 1 && lampSeq.t >= 1.85) { sim.setLamp(true); lampSeq = null; }
  }

  /* -------------------------------------------------------------- 验满 */
  var testK = 0, testWant = 0;  var capMesh = lab.collect.userData.cap;
  var capHome = capMesh.position.clone();
  var capRest = new THREE.Vector3(AF.COL_HOLE, 0.56, 8.2);     // 集气瓶局部坐标
  var paper = lab.strips.full;
  var paperHome = paper.userData.home.clone();
  var paperHomeRot = paper.userData.homeRot.clone();
  var paperTarget = new THREE.Vector3(G.collectX + AF.COL_HOLE, 12.4, 5.5);

  function doTest(v) {
    if (pour.active) return;
    var want = v === undefined ? !sim.testHeld : !!v;
    if (want === sim.testHeld) return;
    if (want) {
      if (AF.Modes && !AF.Modes.guard("test")) return;
      if (sim.collectFill < 0.9 && AF.Modes && !AF.Modes.silent) AF.Modes.event("TEST_EARLY");
    }
    if (AF.Manual && AF.Manual.owns("fulltest")) AF.Manual.reset();
    sim.testHeld = want;
    testWant = want ? 1 : 0;
    if (want) HAND.strip(); else HAND.off();
    if (AF.Sound) AF.Sound.click();
    refreshHint();
  }

  function stepTest(dt) {
    if (AF.Assembly && !AF.Assembly.isComplete()) {
      testWant = 0;
      if (sim.testHeld) sim.testHeld = false;
    }
    testK = AF.damp(testK, testWant, 7, dt);
    if (Math.abs(testK - testWant) < 0.002) testK = testWant;
    var k = testK, e = k * k * (3 - 2 * k);
    capMesh.position.lerpVectors(capHome, capRest, e);
    capMesh.position.y += Math.sin(Math.PI * e) * 2.4;
    capMesh.rotation.x = e * 1.2;
    // 试纸被学生拿在手里时，位置由手动引擎决定
    if (AF.Manual && AF.Manual.owns("fulltest")) return;
    paper.position.lerpVectors(paperHome, paperTarget, e);
    paper.position.y += Math.sin(Math.PI * e) * 5.0;
    paper.rotation.set(
      AF.lerp(paperHomeRot.x, 0, e),
      AF.lerp(paperHomeRot.y, 0, e),
      AF.lerp(paperHomeRot.z, 0, e));
  }

  /* ------------------------------------------------------ 后排：性质验证 */
  function doBurn(kind) {
    if (pour.active) return;
    if (AF.Modes && !AF.Modes.guard(kind)) return;
    if (sim.burn(kind) && AF.Sound) AF.Sound.click();
    refreshHint();
  }

  // 氢气：先通气排尽空气，排完后按钮变成"点燃"
  function doH2() {
    if (pour.active) return;
    var s = sim.r2.h2;
    if (AF.Modes && !AF.Modes.guard("h2")) return;
    var ok = s.stage === 0 ? sim.h2Purge()
            : (s.stage === 1 && s.purge >= 1 ? sim.h2Ignite() : false);
    if (ok) { clipK = 1; syncClip(); if (AF.Sound) AF.Sound.click(); }
    refreshHint();
  }

  function doAg() {
    if (pour.active) return;
    if (AF.Modes && !AF.Modes.guard("ag")) return;
    if (sim.agTest() && AF.Sound) AF.Sound.click();
    refreshHint();
  }

  /* ============================================================ 手动操作 */
  // 实验动作只能靠"按住器材拖动"完成；底部按钮（标准模式）只负责把这一步演示一遍。
  var liftK = 0, cockK = 0, cockManual = false, clipK = 0;
  var R2 = AF.R2;
  var capFree = false, capOnLamp = true;
  var matchLit = false, mPour = null, h2Warned = false;
  var guardMemo = {};
  var ckpt = null, ckpts = {}, demoStep = null;

  function say(t) { if (AF.toast) AF.toast(t); }
  function asmOK() { return !AF.Assembly || AF.Assembly.isComplete(); }
  // 探索模式：做错也照做，后果由仿真算出来，不拦、不提示对错。
  function free() { return !AF.Modes || AF.Modes.getMode() === "explore"; }
  function P(x, y, z) { return new THREE.Vector3(x, y, z); }

  // 一次拖动里同一个动作只问一次守卫：否则手在目标区里晃一下就会刷出一串错误
  function tryGuard(key) {
    if (guardMemo[key] === undefined) guardMemo[key] = !AF.Modes || AF.Modes.guard(key);
    return guardMemo[key];
  }

  function applyLift() {
    LIFT_IDS.forEach(function (id) {
      var p = AF.Assembly && AF.Assembly.get(id);
      if (p) p.obj.position.y = p.pos.y + LIFT_H * liftK;
    });
  }

  function syncClip() {
    clipJawA.position.y = 0.44 + 0.34 * clipK;
    clipJawB.position.y = -0.44 - 0.34 * clipK;
  }

  /* ---- 火柴盒 + 火柴 */
  var MATCHBOX = { x: -30.0, z: 12.0 };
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

  var matchObj = matchProp.clone(true);
  var matchHome = P(MATCHBOX.x - 1.7, 1.22, MATCHBOX.z - 0.45);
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

  /* ---- 氢气导管上的止水夹（夹在一小段橡胶管上） */
  var CLIP = { x: (R2.srcX + R2.h2X) / 2, y: 12 + 22.0, z: R2.rowZ };
  var sleeve = new THREE.Mesh(
    new THREE.CylinderGeometry(AF.TR * 1.55, AF.TR * 1.55, 3.2, 16), M.stopper);
  sleeve.rotation.z = Math.PI / 2;
  sleeve.position.set(CLIP.x, CLIP.y, CLIP.z);
  sleeve.castShadow = true;
  lab.root.add(sleeve);

  var h2Clip = new THREE.Group();
  var clipJawA = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.34, 1.5), M.iron);
  var clipJawB = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.34, 1.5), M.iron);
  var clipSpring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.11, 8, 20), M.chrome);
  clipSpring.position.x = -1.35;
  clipSpring.rotation.y = Math.PI / 2;
  [clipJawA, clipJawB, clipSpring].forEach(function (m) { m.castShadow = true; h2Clip.add(m); });
  h2Clip.position.set(CLIP.x, CLIP.y, CLIP.z);
  lab.root.add(h2Clip);
  syncClip();

  /* ---- 后排器材的拾取代理（后排原本只能靠按钮，现在要能用手拖） */
  var row2 = lab.row2;
  ["na", "cu", "fe"].forEach(function (k) {
    addProxy(row2[k].bottle.userData.plate, new THREE.CylinderGeometry(3.5, 3.5, 0.6, 20),
      0, 0, 0, "plate-" + k, 2);
    addProxy(row2[k].spoon, new THREE.SphereGeometry(1.6, 10, 8), 0, 0.4, 0, "spoon-" + k, 1);
  });
  var dpGeo = new THREE.CylinderGeometry(0.75, 0.75, 13.6, 8);
  addProxy(row2.droppers.cu, dpGeo, 0, 7.0, 0, "dropper-cu", 1);
  addProxy(row2.droppers.fe, dpGeo, 0, 7.0, 0, "dropper-fe", 1);
  addProxy(row2.ion.dropper, dpGeo, 0, 7.0, 0, "dropper-ion", 1);
  addProxy(h2Clip, new THREE.BoxGeometry(2.6, 1.9, 1.8), 0, 0, 0, "h2clip", 0);
  addProxy(matchObj, new THREE.BoxGeometry(0.9, 4.3, 0.9), 0, 1.9, 0, "match", 0);

  NAME["plate-na"] = "玻璃片（钠瓶）";
  NAME["plate-cu"] = "玻璃片（铜瓶）";
  NAME["plate-fe"] = "玻璃片（铁瓶）";
  NAME["dropper-cu"] = "胶头滴管（铜瓶加水）";
  NAME["dropper-fe"] = "胶头滴管（铁瓶加水）";
  NAME["dropper-ion"] = "胶头滴管（AgNO₃ 溶液）";
  NAME.h2clip = "止水夹";
  NAME.match = "火柴";
  NAME.matchbox = "火柴盒";

  /* ---- 手动引擎 */
  AF.Manual.init({ camera: camera, toast: say, sound: AF.Sound });
  AF.Manual.onGrabStart = function () { guardMemo = {}; h2Warned = false; demoStep = null; };

  // 台面上摆着的东西：拖着别的器材经过时，矮的抬起来越过，高的挡住并出声
  AF.Manual.addBlocker({ x: G.hclX, z: G.reagentZ, r: 3.0, top: 11.5, mat: "glass" });
  AF.Manual.addBlocker({ x: G.mno2X, z: G.reagentZ, r: 3.0, top: 10.5, mat: "glass" });
  AF.Manual.addBlocker({ x: G.dishX, z: G.frontZ, r: 4.9, top: 1.5, mat: "glass" });
  AF.Manual.addBlocker({ x: MATCHBOX.x, z: MATCHBOX.z, r: 2.3, top: 1.2, mat: "paper" });
  var capBlocker = AF.Manual.addBlocker({ x: capOff.x, z: capOff.z, r: 1.9, top: 2.3, mat: "glass" });

  /* ---- 灯帽：摘下来放台面，盖回去熄灯 */
  AF.Manual.add({
    id: "lampCap", kind: "carry", obj: lab.lampCap, mat: "glass", r: 1.9, carryZ: capOff.z,
    enabled: asmOK,
    rest: function () {
      return { pos: capOnLamp ? capOn : capOff, rot: { x: 0, y: 0, z: 0 } };
    },
    onGrab: function () { capFree = true; capWant = capOnLamp ? 0 : 1; capK = capWant; },
    zones: [
      {
        id: "bench", at: P(capOff.x, capOff.y + 1.0, capOff.z), r: 5.0,
        pose: { pos: capOff, rot: { x: 0, y: 0, z: 0 } },
        release: function () { capOnLamp = false; return true; }
      },
      {
        id: "lamp", at: P(capOn.x, capOn.y + 1.0, capOn.z), r: 4.2,
        pose: { pos: capOn, rot: { x: 0, y: 0, z: 0 } },
        hold: function (z, dt, t) {
          if (!sim.lampOn || t < 0.35) return;
          sim.setLamp(false);
          if (AF.Sound) AF.Sound.contact("glass", 0.5);
          say("灯帽盖上，酒精灯熄灭了");
        },
        release: function () { capOnLamp = true; return true; }
      }
    ]
  });

  /* ---- 火柴：先在磷面上划着，再凑到灯芯 / 燃烧匙 / 氢气瓶口 */
  var wickAt = P(lab.lamp.position.x, lab.lamp.position.y + AF.LAMP_WICK_Y + 0.3, lab.lamp.position.z);
  var wickPose = P(lab.lamp.position.x - 1.68, lab.lamp.position.y + AF.LAMP_WICK_Y - 2.77, lab.lamp.position.z);
  var matchZones = [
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
        sim.setLamp(true);
        if (AF.Sound) AF.Sound.contact("wood", 0.4);
        say("酒精灯点着了");
      }
    }
  ];
  ["na", "cu", "fe"].forEach(function (k) {
    var x = row2[k].x;
    matchZones.push({
      id: "spoon-" + k, at: P(x, 12 + R2.spoonRest + 0.5, R2.rowZ), r: 4.2,
      pose: { pos: P(x, 12 + R2.spoonRest - 3.1, R2.rowZ), rot: { x: 0, y: 0, z: 0 } },
      enter: function (z) {
        z._done = false;
        z._air = false;
        var s = sim.r2[k];
        if (s.stage !== 0) { say("已经点过了"); return false; }
        if (s.drop > 0.1) { say("先把燃烧匙提回瓶口"); return false; }
        if (s.plate < 0.9) {
          if (!free()) { say("先把瓶口的玻璃片取下来"); return false; }
          z._air = true;                    // 玻璃片还盖着：燃烧匙在空气里，碰不到氯气
        }
        return true;
      },
      hold: function (z, dt, t) {
        if (!matchLit || z._done || t < 0.35) return;
        z._done = true;
        if (z._air) {
          if (sim.burnIgniteAir(k)) {
            if (AF.Sound) AF.Sound.contact("wood", 0.4);
            if (k === "na") {
              say("钠在空气里烧起来了：黄色火焰，没有白烟");
              if (AF.Modes) AF.Modes.event("AIR_BURN");
            } else {
              say(k === "cu" ? "铜丝在空气里点不着" : "铁丝在空气里点不着");
              if (AF.Modes) AF.Modes.event("NO_IGNITE");
            }
          }
          return;
        }
        if (!tryGuard(k)) return;
        if (sim.burnIgnite(k)) {
          if (AF.Sound) AF.Sound.contact("wood", 0.4);
          say("点着了：按住燃烧匙往下拖，伸进瓶里");
        }
      }
    });
  });
  matchZones.push({
    id: "h2", at: P(R2.h2X + 1.4, 12 + AF.COL_TOP + 0.4, R2.rowZ), r: 4.2,
    pose: { pos: P(R2.h2X + 1.4, 12 + AF.COL_TOP - 3.2, R2.rowZ), rot: { x: 0, y: 0, z: 0 } },
    enter: function (z) {
      z._done = false;
      z._blast = false; z._empty = false;
      var s = sim.r2.h2;
      if (s.stage >= 2) { say("氢气已经在燃烧了"); return false; }
      if (!free()) {
        if (s.stage === 0) { say("先打开止水夹通入氢气，把瓶里的空气排尽"); return false; }
        if (s.purge < 1) {
          say("空气还没排尽，现在点燃会爆炸");
          if (!h2Warned && AF.Modes && !AF.Modes.silent) { h2Warned = true; AF.Modes.event("H2_NOT_PURGED"); }
          return false;
        }
        return true;
      }
      // 探索模式：照做。瓶里没氢气就白烧；空气没排尽就爆炸
      z._empty = s.stage === 0;
      z._blast = s.stage === 1 && s.purge < 1;
      return true;
    },
    hold: function (z, dt, t) {
      if (!matchLit || z._done || t < 0.35) return;
      z._done = true;
      if (z._empty) { say("瓶里还没有氢气，火柴白烧了"); return; }
      if (z._blast) {
        if (sim.h2Explode()) {
          if (AF.Sound) { AF.Sound.thud(1); AF.Sound.contact("glass", 1); }
          say("氢气和空气混合后被点燃：爆炸了，瓶里的气体要重新排尽");
          if (AF.Modes) AF.Modes.event("H2_BLAST");
        }
        return;
      }
      if (!tryGuard("h2")) return;
      if (sim.h2Ignite()) {
        if (AF.Sound) AF.Sound.contact("wood", 0.4);
        say("氢气点着了：苍白色火焰");
      }
    }
  });

  AF.Manual.add({
    id: "match", kind: "carry", obj: matchObj, mat: "wood", r: 0.7, minY: 0.1,
    carryZ: MATCHBOX.z,
    rest: function () { return { pos: matchHome, rot: matchHomeRot }; },
    onDropOut: function () { matchLit = false; },
    onRelease: function () { matchLit = false; },
    zones: matchZones
  });

  /* ---- 试剂瓶：拖到漏斗口 / 烧瓶口上方，按住不动就开始倒 */
  function mPourHold(kind, t, cfg) {
    var c = cfg || POUR[kind], R = REAGENT[kind];
    if (!mPour || mPour.kind !== kind) mPour = { kind: kind, fired: false, snd: false };
    mPour.cfg = c;
    var ks = seg(t, 0.0, 0.6);
    R.rest.visible = ks > 0.001;
    R.stopper.visible = ks <= 0.001;
    R.rest.position.lerpVectors(R.stStart, R.stRest, ks);
    R.rest.position.y += Math.sin(Math.PI * ks) * 3.2;
    R.rest.rotation.z = (Math.PI / 2) * ks;
    if (c.lift) { liftK = Math.max(liftK, seg(t, 0.0, 0.7)); applyLift(); }
    var on = t > 0.75 && t < 2.5;
    if (on) {
      vfx.stream.material = c.powder ? M.mno2 : vfx.streamMat;
      vfx.setStream(c.from, c.to);
      if (AF.Sound && !mPour.snd) { AF.Sound.startPour(c.powder ? 0.05 : 0.10); mPour.snd = true; }
    } else if (mPour.snd) {
      vfx.setStream(null);
      if (AF.Sound) AF.Sound.stopPour();
      mPour.snd = false;
    }
    if (!mPour.fired && t >= 1.3) {
      mPour.fired = true;
      if (c.sim() && c.done) c.done();
    }
  }

  function stopManualPour() {
    if (!mPour) return;
    var R = REAGENT[mPour.kind];
    R.rest.visible = false;
    R.stopper.visible = true;
    vfx.setStream(null);
    if (AF.Sound) AF.Sound.stopPour();
    if (mPour.cfg.lift) { liftK = 0; applyLift(); }
    mPour = null;
  }

  // 加错容器：仿真照做，后果自己出来（探索模式专用）
  var POUR_WRONG = {
    mno2: {                                   // 二氧化锰 → 分液漏斗
      pose: { x: -36.0, y: 58.5, z: 0.0, rz: 1.85 },
      from: new THREE.Vector3(-45.9, 53.0, 0),
      to: new THREE.Vector3(-48.24, 51.7, 0),
      lift: false, powder: true,
      sim: function () { return sim.addMnO2ToSep(); },
      done: function () {
        say("二氧化锰倒进了分液漏斗");
        if (AF.Modes) AF.Modes.event("MNO2_IN_SEP");
      }
    },
    hcl: {                                    // 浓盐酸 → 烧瓶
      pose: { x: -33.0, y: 40.5, z: 0.0, rz: 1.85 },
      from: new THREE.Vector3(-44.0, 36.2, 0),
      to: new THREE.Vector3(-47.5, 31.4, 0),
      lift: true, powder: false,
      sim: function () { return sim.pourHClToFlask(); },
      done: function () {
        say("浓盐酸直接倒进了烧瓶");
        if (AF.Modes) AF.Modes.event("HCL_IN_FLASK");
      }
    }
  };

  ["hcl", "mno2"].forEach(function (k) {
    var c = POUR[k], R = REAGENT[k], w = POUR_WRONG[k];
    AF.Manual.add({
      id: k, kind: "carry", obj: R.bottle, mat: "glass", r: 3.0, carryZ: G.reagentZ,
      enabled: asmOK,
      rest: function () { return { pos: R.home, rot: R.homeRot }; },
      onGrab: function () { if (AF.Sound) AF.Sound.clink(0.07); },
      zones: [{
        id: "pour", at: c.to.clone(), r: 5.5,
        pose: { pos: P(c.pose.x, c.pose.y, c.pose.z), rot: { x: 0, y: 0, z: c.pose.rz } },
        enter: function () {
          if (k === "mno2" && sim.mno2Added) { say("二氧化锰已经加过了"); return false; }
          if (k === "hcl" && sim.hclAdded) { say("浓盐酸已经加过了"); return false; }
          // 探索模式下不拦：倒入的动作本来就会把双孔塞提起来
          if (k === "mno2" && liftK < 0.6 && !free()) {
            say("瓶口被塞子堵着：先按住双孔塞往上提");
            return false;
          }
          return tryGuard(c.guard);
        },
        hold: function (z, dt, t) { mPourHold(k, t, c); },
        leave: function () { stopManualPour(); }
      }, {
        id: "wrong", at: w.to.clone(), r: 5.5,
        pose: { pos: P(w.pose.x, w.pose.y, w.pose.z), rot: { x: 0, y: 0, z: w.pose.rz } },
        enter: function () {
          if (!free()) return false;           // 标准模式不提供这条错路
          if (k === "mno2" && (sim.mno2Added || sim.mno2InSep > 1e-9)) { say("二氧化锰已经加过了"); return false; }
          if (k === "hcl" && (sim.hclAdded || sim.hclInFlask)) { say("浓盐酸已经加过了"); return false; }
          return true;
        },
        hold: function (z, dt, t) { mPourHold(k, t, w); },
        leave: function () { stopManualPour(); }
      }]
    });
  });

  /* ---- 双孔塞组件：往上提，瓶口才露出来（加二氧化锰前必须做） */
  AF.Manual.add({
    id: "stopper", kind: "progress", obj: lab.stopper, mat: "rubber", axis: "up", pxRange: 70,
    enabled: asmOK,
    get: function () { return liftK; },
    set: function (k) { liftK = k; applyLift(); },
    commit: function (k) { liftK = k > 0.5 ? 1 : 0; applyLift(); }
  });

  /* ---- 分液漏斗活塞：向右拖开，向左拖关 */
  AF.Manual.add({
    id: "cock", kind: "progress", obj: lab.sep.userData.handle, mat: "glass",
    axis: "right", pxRange: 64, snapAt: 0.5,
    enabled: asmOK,
    get: function () { return sim.cockOpen ? 1 : 0; },
    set: function (k) { cockManual = true; cockK = k; },
    commit: function (k) {
      cockManual = false;
      var want = k > 0.5;
      if (want === sim.cockOpen) return;
      if (!tryGuard("cock")) return;
      sim.setCock(want);
      if (AF.Sound) AF.Sound.click();
    }
  });

  /* ---- 验满试纸：拖到集气瓶短导管出口，按住等它变蓝 */
  AF.Manual.add({
    id: "fulltest", kind: "carry", obj: paper, mat: "paper", r: 0.9,
    enabled: asmOK,
    rest: function () { return { pos: paperHome, rot: paperHomeRot }; },
    zones: [{
      id: "vent", at: paperTarget.clone(), r: 4.6,
      pose: { pos: paperTarget.clone(), rot: { x: 0, y: 0, z: 0 } },
      enter: function (z) {
        z._done = false;
        if (!tryGuard("test")) return false;
        if (sim.collectFill < 0.9 && AF.Modes && !AF.Modes.silent) AF.Modes.event("TEST_EARLY");
        testWant = 1;
        return true;
      },
      hold: function (z, dt, t) {
        if (z._done || t < 0.35) return;
        z._done = true;
        sim.testHeld = true;
        if (AF.Sound) AF.Sound.click();
      },
      leave: function () { sim.testHeld = false; testWant = 0; }
    }]
  });

  /* ---- 后排：玻璃片 / 燃烧匙 / 加水滴管 / 氯离子检验滴管 / 止水夹 */
  ["na", "cu", "fe"].forEach(function (k) {
    AF.Manual.add({
      id: "plate-" + k, kind: "progress", obj: row2[k].bottle.userData.plate, mat: "glass",
      axis: "down", pxRange: 90,
      enabled: function () { return sim.r2[k].stage === 0; },
      why: function () { return "这一步已经过了，玻璃片不用再动"; },
      get: function () { return sim.r2[k].plate; },
      set: function (v) { sim.r2[k].plate = v; },
      commit: function () {}
    });
    AF.Manual.add({
      id: "spoon-" + k, kind: "progress", obj: row2[k].spoon, mat: "metal",
      axis: "down", pxRange: 110,
      enabled: function () { var s = sim.r2[k]; return s.stage === 0 || (s.stage === 2 && !s.inAir); },
      why: function () {
        return sim.r2[k].inAir ? "玻璃片还盖着，燃烧匙伸不进瓶里" : "燃烧已经结束，燃烧匙不用再动";
      },
      get: function () { return sim.r2[k].drop; },
      set: function (v) { var s = sim.r2[k]; if (s.stage === 0 || s.stage === 2) s.drop = v; },
      commit: function (v) {
        var s = sim.r2[k];
        if (s.stage === 2 && v > 0.5 && sim.burnLower(k) && AF.Sound) AF.Sound.click();
      }
    });
  });

  ["cu", "fe"].forEach(function (k) {
    AF.Manual.add({
      id: "dropper-" + k, kind: "progress", obj: row2.droppers[k], mat: "rubber",
      axis: "up", pxRange: 100,
      enabled: function () { var s = sim.r2[k]; return s.stage === 5 && s.needWater; },
      why: function () {
        return sim.r2[k].stage < 5 ? "等燃烧结束再加水" : "水已经加过了";
      },
      get: function () { return AF.clamp(sim.r2[k].water / 0.42, 0, 1); },
      set: function (v) {
        var s = sim.r2[k];
        if (s.stage === 5 && s.needWater) { s.water = v * 0.42; s.back = 0; }
      },
      commit: function (v) {
        var s = sim.r2[k];
        if (v > 0.8 && s.stage === 5 && s.needWater && sim.addWater(k) && AF.Sound) AF.Sound.squeeze();
      }
    });
  });

  AF.Manual.add({
    id: "dropper-ion", kind: "progress", obj: row2.ion.dropper, mat: "rubber",
    axis: "up", pxRange: 110,
    enabled: function () { return sim.r2.ag.stage === 0; },
    why: function () { return "氯离子检验已经做过了"; },
    get: function () { return AF.clamp(sim.r2.ag.move, 0, 1); },
    set: function (v) { if (sim.r2.ag.stage === 0) sim.r2.ag.move = v; },
    commit: function (v) {
      if (v > 0.8 && sim.r2.ag.stage === 0 && tryGuard("ag") && sim.agDrop() && AF.Sound) {
        AF.Sound.squeeze();
      }
    }
  });

  AF.Manual.add({
    id: "h2clip", kind: "progress", obj: h2Clip, mat: "metal", axis: "right",
    pxRange: 60, snapAt: 0.5,
    get: function () { return clipK; },
    set: function (k) { clipK = k; syncClip(); },
    commit: function (k) {
      clipK = k > 0.5 ? 1 : 0;
      syncClip();
      var s = sim.r2.h2;
      if (clipK === 1 && s.stage === 0 && tryGuard("h2") && sim.h2Purge()) {
        if (AF.Sound) AF.Sound.click();
        say("氢气通进去了：等瓶里的空气排尽再点火");
      }
    }
  });

  /* ---- 存档点：每一步开始时记一次，"重置这一步"回到这里 */
  function checkpoint() {
    ckpt = {
      step: AF.Modes ? AF.Modes.stepIndex() : 0,
      sim: sim.snapshot(),
      asm: AF.Assembly ? AF.Assembly.snapshot() : null,
      cap: capOnLamp, clip: clipK
    };
    ckpts[ckpt.step] = ckpt;
  }

  // 按了"演示这一步"：记住是哪一步，方便演示完再回到它
  function markDemo() { demoStep = AF.Modes ? AF.Modes.stepIndex() : 0; }

  function resetStep() {
    // 刚看过某一步的演示：回到那一步的开头，学生自己再拖一遍
    var i = demoStep !== null ? demoStep : (ckpt ? ckpt.step : 0);
    var c = ckpts[i] || ckpt;
    if (!c) return;
    demoStep = null;
    if (AF.Demo && AF.Demo.isActive()) AF.Demo.stop();
    cancelLeak();
    lampSeq = null;
    if (pour.active) endPour();
    stopManualPour();
    HAND.off();
    AF.Manual.reset();
    sim.restore(c.sim);
    if (AF.Assembly && c.asm) AF.Assembly.restore(c.asm);
    capFree = false; capOnLamp = c.cap;
    capWant = capOnLamp ? 0 : 1; capK = capWant;
    clipK = c.clip; syncClip();
    liftK = 0; applyLift();
    cockManual = false; matchLit = false;
    testWant = 0; testK = 0;
    leakRecorded = !!sim.leakChecked; leakWas = !!sim.leakChecked;
    vfx.reset();
    vfx.resetRow2();
    if (AF.Sound) { AF.Sound.stopPour(); AF.Sound.stopRise(); }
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
    leak: $("btn-leak"), mno2: $("btn-mno2"), hcl: $("btn-hcl"),
    cock: $("btn-cock"), lamp: $("btn-lamp"), test: $("btn-test"),
    na: $("btn-na"), cu: $("btn-cu"), fe: $("btn-fe"), h2: $("btn-h2"), ag: $("btn-ag"),
    step: $("btn-step"), demo: $("btn-demo"), reset: $("btn-reset")
  };
  btn.leak.addEventListener("click", function () { markDemo(); doLeak(); });
  btn.mno2.addEventListener("click", function () { markDemo(); startPour("mno2"); });
  btn.hcl.addEventListener("click", function () { markDemo(); startPour("hcl"); });
  btn.cock.addEventListener("click", function () { markDemo(); doCock(); });
  btn.lamp.addEventListener("click", function () { markDemo(); doLamp(); });
  btn.test.addEventListener("click", function () { markDemo(); doTest(); });
  btn.na.addEventListener("click", function () { markDemo(); doBurn("na"); });
  btn.cu.addEventListener("click", function () { markDemo(); doBurn("cu"); });
  btn.fe.addEventListener("click", function () { markDemo(); doBurn("fe"); });
  btn.h2.addEventListener("click", function () { markDemo(); doH2(); });
  btn.ag.addEventListener("click", function () { markDemo(); doAg(); });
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

  function phenomenaDone() {
    return sim.collectFill >= 0.98 && sim.wetBleach > 0.9 && sim.kiBlue > 0.8;
  }

  // 下一步该按哪个按钮（用来把那个按钮标成主色）
  function nextAction() {
    if (pour.active || leakSeq) return null;
    if (AF.Assembly && !AF.Assembly.isComplete()) return null;
    if (!sim.leakChecked) return "leak";
    if (!sim.mno2Added) return "mno2";
    if (!sim.hclAdded) return "hcl";
    if (!sim.cockOpen) return "cock";
    if (phenomenaDone()) {
      if (sim.lampOn) return "lamp";
      if (sim.cockOpen) return "cock";
      return null;
    }
    if (!sim.lampOn) return "lamp";
    if (sim.collectFill >= 0.98 && sim.fullTest <= 0.5 && !sim.testHeld) return "test";
    return null;
  }

  var ACT_KEYS = ["leak", "mno2", "hcl", "cock", "lamp", "test", "na", "cu", "fe", "h2", "ag"];
  var FRONT_KEYS = ["leak", "mno2", "hcl", "cock", "lamp", "test"];
  var BACK_KEYS = ["na", "cu", "fe", "h2", "ag"];

  function syncButtons() {
    var na = nextAction();
    var allow = AF.Modes ? AF.Modes.acts() : null;
    var h2s = sim.r2.h2;
    btn.cock.textContent = sim.cockOpen ? "关闭活塞" : "打开活塞";
    btn.lamp.textContent = sim.lampOn ? "熄灭酒精灯" : "点燃酒精灯";
    btn.test.textContent = sim.testHeld ? "撤下试纸" : "验满";
    btn.h2.textContent = h2s.stage === 0 ? "通入氢气"
      : (h2s.stage === 1 ? (h2s.purge >= 1 ? "点燃氢气" : "排空气中…") : "氢气燃烧中");
    btn.leak.disabled = !!leakSeq || pour.active;
    btn.mno2.disabled = pour.active || sim.mno2Added;
    btn.hcl.disabled = pour.active || sim.hclAdded;
    btn.cock.disabled = pour.active;
    btn.lamp.disabled = pour.active || !!leakSeq;
    btn.test.disabled = pour.active;
    btn.na.disabled = pour.active || sim.r2.na.stage > 0;
    btn.cu.disabled = pour.active || sim.r2.cu.stage > 0;
    btn.fe.disabled = pour.active || sim.r2.fe.stage > 0;
    btn.h2.disabled = pour.active || h2s.stage >= 2 || (h2s.stage === 1 && h2s.purge < 1);
    btn.ag.disabled = pour.active || sim.r2.ag.stage > 0;

    ACT_KEYS.forEach(function (k) {
      btn[k].classList.toggle("btn-primary", na === k);
      btn[k].classList.toggle("btn-ghost", na !== k);
      btn[k].hidden = !!(allow && allow.indexOf(k) < 0);
    });
    var frontOn = FRONT_KEYS.some(function (k) { return !btn[k].hidden; });
    var backOn = BACK_KEYS.some(function (k) { return !btn[k].hidden; });
    $("ag-front").hidden = !frontOn;
    $("ag-back").hidden = !backOn;
    // 探索模式没有步骤按钮，也没有"重置这一步"（没有步骤可重置）
    var std = !AF.Modes || AF.Modes.getMode() === "standard";
    $("ag-cap").hidden = !(std && (frontOn || backOn));
    btn.step.hidden = !std;
    btn.step.textContent = demoStep !== null ? "重做这一步" : "重置这一步";
    if (AF.Layout) AF.Layout.measure();
  }

  var PART_NAME = {
    flask: "圆底烧瓶", stopper: "双孔橡胶塞", sep: "分液漏斗", delivery: "导气管",
    lamp: "酒精灯", wash1: "洗气瓶①", wash2: "洗气瓶②", collect: "集气瓶",
    prop: "性质验证瓶", beaker: "烧杯", funnel: "倒扣漏斗"
  };

  function refreshHint() {
    var t = "";
    var explore = !!(AF.Modes && AF.Modes.getMode() === "explore");
    if (AF.Assembly && !AF.Assembly.isComplete()) {
      var n = AF.Assembly.nextNeeded();
      t = n
        ? "把台面上的零件拖到装置里。下一件：<b>" + (PART_NAME[n.id] || n.id) + "</b>（靠近目标位置会自动吸附）。"
        : "装置还没装完，继续把台面上的零件拖到位置。";
    } else if (pour.active) {
      t = pour.kind === "hcl" ? "把浓盐酸倒进分液漏斗。" : "把二氧化锰粉末加进圆底烧瓶。";
    } else if (leakSeq) {
      t = leakSeq.phase === 1
        ? "正在微热烧瓶：瓶内气体受热膨胀，从尾气漏斗边缘冒出一串气泡。"
        : "停止加热：气体收缩，NaOH 溶液升进漏斗颈形成液柱——装置不漏气。";
    } else if (explore) {
      // 探索模式不给下一步该做什么：学生凭记忆自己做
      t = "探索模式：自己动手。按住器材并拖动就能操作；忘了怎么做，切到标准模式看一遍演示。";
    } else if (sim.done) {
      t = "实验完成。干燥布条不褪色、湿润布条褪色，说明氯气的漂白需要水参与。";
    } else if (!sim.leakChecked) {
      t = "第一步：检查装置气密性。关好分液漏斗活塞，取下灯帽，划火柴点燃酒精灯微热烧瓶，再把灯帽盖回去。";
    } else if (!sim.mno2Added) {
      t = "气密性良好。按住二氧化锰试剂瓶拖到烧瓶口上方把粉末倒进去——瓶口被塞子堵着时，先按住双孔塞往上提。";
    } else if (!sim.hclAdded) {
      t = "按住浓盐酸试剂瓶，拖到分液漏斗口上方把酸倒进去。";
    } else if (!sim.cockOpen) {
      t = "按住分液漏斗的活塞手柄向右拖开，让浓盐酸逐滴落到二氧化锰上。";
    } else if (!sim.lampOn && !sim.reacted) {
      t = "常温下反应很慢。取下灯帽，划火柴点燃酒精灯，用外焰加热石棉网。";
    } else if (!sim.reacted) {
      t = "正在升温，反应还没有明显开始……";
    } else if (sim.collectFill < 0.98) {
      t = "氯气经洗气瓶除杂、干燥后，正在集气瓶里自下而上充气（充满度 " +
        Math.round(sim.collectFill * 100) + "%）。";
    } else if (sim.fullTest <= 0.5) {
      t = sim.testHeld
        ? "试纸已放在出口，等氯气从短导管逸出……"
        : "集气瓶已充满。按住表面皿上的淀粉-KI 试纸，拖到短导管出口处按住，等它变蓝。";
    } else if (!phenomenaDone()) {
      t = "验满成功。氯气进入性质验证瓶，观察布条和试纸的变化。";
    } else if (sim.lampOn || sim.cockOpen) {
      t = "现象都出来了。结束实验：<b>先把灯帽盖回酒精灯</b>，等装置冷却后再把活塞手柄往回拖关上。";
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
        jumpTo(AF.Assembly.isComplete() ? VIEWS.overview : VIEWS.parts);
      }
    });
  });
  syncSeg();

  /* -------------------------------------------------------------- reset */
  function reset(keepAsm) {
    if (AF.Demo && AF.Demo.isActive()) AF.Demo.stop();
    cancelLeak();
    lampSeq = null; capWant = 0; capK = 0;
    capFree = false; capOnLamp = true;
    HAND.off();
    if (pour.active) endPour();
    stopManualPour();
    if (AF.Manual) AF.Manual.reset();
    liftK = 0; cockManual = false; matchLit = false; clipK = 0; syncClip();
    Object.keys(REAGENT).forEach(function (k) {
      var R = REAGENT[k];
      R.bottle.position.copy(R.home);
      R.bottle.rotation.copy(R.homeRot);
      R.rest.visible = false;
      R.stopper.visible = true;
    });
    LIFT_IDS.forEach(function (id) {
      var p = AF.Assembly && AF.Assembly.get(id);
      if (p) { p.obj.position.copy(p.pos); p.obj.rotation.copy(p.rot); }
    });
    sim.reset();
    sim.testHeld = false;
    testWant = 0; testK = 0;
    leakRecorded = false; leakWas = false;
    if (AF.Assembly) {
      if (!keepAsm) AF.Assembly.setInitial(AF.Assembly.initial);
      AF.Assembly._hoseDirty = true;
    }
    vfx.reset();
    vfx.resetRow2();
    if (AF.Params) AF.Params.sync();
    if (AF.Sound) { AF.Sound.stopPour(); AF.Sound.stopRise(); }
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
    cancelLeak: cancelLeak,
    // 演示用：动作入口（startPour / doLeak…）在上一个动作没结束时是直接 return 的，
    // 演示必须等这些动作落定再发下一个，否则动作会被静默丢掉。
    // 检漏不算在内 —— 它的两个阶段由演示用 until / leakEnd 自己控制。
    busy: function () {
      return !!pour.active || !!lampSeq ||
        !!(AF.Assembly && AF.Assembly.isBusy && AF.Assembly.isBusy());
    },
    leaking: function () { return !!leakSeq; },
    leakHold: false,
    // 面板里的方程式 / 思考题点击后飞到对应装置
    focus: function (x, y, z, r, az, pol) {
      goal.tx = x; goal.ty = y; goal.tz = z;
      goal.dist = AF.clamp(r * 3.1, 44, 240);
      goal.az = az === undefined ? goal.az : az;
      goal.pol = pol === undefined ? goal.pol : pol;
    },
    act: function (k, v) {
      if (k === "leak") return doLeak();
      if (k === "leakEnd") return endLeakHeat();
      if (k === "mno2") return startPour("mno2");
      if (k === "hcl") return startPour("hcl");
      if (k === "cock") return doCock(v);
      if (k === "lamp") return doLamp(v);
      if (k === "test") return doTest(v);
      if (k === "na" || k === "cu" || k === "fe") return doBurn(k);
      if (k === "h2") return doH2();
      if (k === "ag") return doAg();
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
  // 按登记表收集所有采样折射贴图的 mesh（玻璃、液体、气泡…），渲背景通道时统一隐藏。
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
    if (AF.Assembly) {
      AF.Assembly.tick(dt);
      sim.assembled = AF.Assembly.isComplete();
    }
    if (!pour.active && liftK > 0.001) applyLift();
    stepPour(dt);
    stepLeak(dt);
    stepLamp(dt);
    stepTest(dt);
    if (AF.Manual) AF.Manual.tick(dt);
    if (carryId) {
      var cp = AF.Assembly && AF.Assembly.get(carryId);
      if (!cp || !cp.path) { HAND.off(); carryId = null; }
    }
    sim.tick(dt);
    if (AF.Learn) AF.Learn.tick(sim, dt);
    vfx.update(dt, sim, AF.Assembly);
    vfx.updateRow2(dt, sim);
    watchLeak();

    // 火柴的火焰
    matchFlame.visible = matchLit;
    if (matchLit) {
      var mj = 1 + 0.08 * Math.sin(worldClock * 23.0) + 0.04 * Math.sin(worldClock * 41.0);
      matchFlame.scale.set(1, mj, 1);
    }

    // 没拿着的加水滴管慢慢落回烧杯（手动拖到一半松手时不会悬在半空）
    ["cu", "fe"].forEach(function (k) {
      var s = sim.r2[k];
      if (s.stage === 5 && s.needWater && !(AF.Manual && AF.Manual.isHolding("dropper-" + k))) {
        s.water = AF.damp(s.water, 0, 6, dt);
      }
    });

    // 手动点灯微热（瓶里还没有药品）就是检漏：按检漏的升温速度算，不必等太久
    if (sim.lampOn && !sim.mno2Added && !sim.hclAdded) sim.leakMode = true;

    // 活塞手柄：关闭时竖直，打开时放平（学生正捏着它拖的时候跟着手走）
    var ud = lab.sep.userData;
    ud.open = cockManual ? cockK : AF.damp(ud.open, sim.cockOpen ? 1 : 0, 10, dt);
    ud.handle.rotation.x = (Math.PI / 2) * ud.open;

    // 瓶塞组件抬起时，导气管与洗气瓶①之间的橡胶管先断开
    if (Math.max(pour.liftK, liftK) > 0.01 && lab.hoses[0]) lab.hoses[0].visible = false;

    if (AF.Sound) {
      var b = Math.max(sim.bubWash1, sim.bubWash2, sim.bubTail, sim.leakBubbles, sim.bubFlask * 0.6);
      if (b > 0.12) {
        soundBubble -= dt;
        if (soundBubble <= 0) { AF.Sound.bubble(0.03 + 0.03 * b); soundBubble = 0.22 + Math.random() * 0.45; }
      }
    }
  }

  refreshHint();
  syncButtons();

  /* 调试/截图：?view=xxx&auto=1&t=8（秒）确定性快进 */
  // 固定脚本：检漏 → 加 MnO₂ → 加浓盐酸 → 开活塞 → 点灯 → 验满
  function autoRun(limit) {
    var plan = [["leak", 0], ["mno2", 9], ["hcl", 15], ["cock", 21], ["lamp", 23], ["test", 100]];
    var now = 0;
    for (var pi = 0; pi < plan.length; pi++) {
      if (plan[pi][1] > limit) break;
      while (now < plan[pi][1]) { stepWorld(1 / 60); now += 1 / 60; }
      AF.app.act(plan[pi][0]);
    }
    while (now < limit) { stepWorld(1 / 60); now += 1 / 60; }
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
      var canDrag = movable || !!md;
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
          " p=" + p.obj.position.toArray().map(function (n) { return n.toFixed(1); }).join(",") +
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

    if (STATS.on) {
      STATS.frames++;
      STATS.acc += raw;
      if (STATS.frames >= 6) {
        var f = STATS.frames;
        var a = Math.max(1e-3, STATS.acc);
        statsPaint(Math.round(f / a), (a / f) * 1000);
        STATS.frames = 0;
        STATS.acc = 0;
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

      // 不受光、无纹理、非加色的半透明壳盖在器皿上 = 一层灰膜。
      // 气体材质（有 gasU）、带贴图的标签、加色混合的气泡/火焰都是合法写法，不参与判定。
      if (m.isMeshBasicMaterial && m.transparent && m.colorWrite !== false && !o.userData.okUnlit) {
        var isGas = !!(m.userData && m.userData.gasU);
        if (!isGas && !m.map && m.blending !== THREE.AdditiveBlending && m.opacity > 0.02) {
          bad.push("纯色填充壳: " + (o.name || o.geometry.type) + " alpha=" + m.opacity.toFixed(3));
        }
      }
    });

    scene.traverse(function (o) {
      if (!o.isMesh || !o.material || !o.material.color) return;
      var c = o.material.color;
      if (Math.max(c.r, c.g, c.b) > 1.001) {
        bad.push("颜色超过 1.0: " + (o.name || o.geometry.type) + " —— 检查是否漏了 AF.lin()");
      }
    });

    // 离屏缓冲：尺寸必须乘 DPR，必须开 MSAA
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

    // 产物必须是零依赖的单文件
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

    var allow = opt.allow || [
      // 插在瓶口 / 瓶内的
      ["sep", "flask"], ["sepStopper", "sep"], ["stopper", "flask"],
      ["stopper", "sep"], ["sep", "delivery"],
      ["stopper", "wash1"], ["stopper", "wash2"], ["stopper", "collect"], ["stopper", "prop"],
      ["delivery", "flask"], ["delivery", "stopper"],
      // 夹在铁架台上的
      ["ring", "stand"], ["clamp", "stand"], ["gauze", "ring"], ["lamp", "gauze"],
      // 灯帽盖在灯上
      ["lamp", "lampCap"],
      // 尾气漏斗倒扣在烧杯里
      ["funnel", "beaker"],
      // 用品平放在表面皿上
      ["strips", "dish"],
      // 软管接在器材上
      ["hose", "flask"], ["hose", "wash1"], ["hose", "wash2"], ["hose", "collect"],
      ["hose", "prop"], ["hose", "beaker"]
    ];
    var skipKeys = (opt.skip || ["root", "stand", "r2", "bench"]).concat(opt.extra || []);
    var parts = opt.parts || { stand: ["base", "rod"] };

    var skip = {};
    allow.forEach(function (p) { skip[p[0] + "|" + p[1]] = 1; skip[p[1] + "|" + p[0]] = 1; });
    skipKeys.forEach(function (k) { skip[k + "|" + k] = 1; });

    // 只量"看得见的实体"：拾取代理（材质 visible:false）、粒子池（InstancedMesh）
    // 和隐藏的子树都不算器材尺寸，否则包围盒会被撑大，判定失真。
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

  window.__af = {
    AF: AF, sim: sim, vfx: vfx, lab: lab, scene: scene, camera: camera,
    audit: AF.audit, auditLayout: AF.auditLayout,
    renderer: renderer, goal: goal, cam: cam, VIEWS: VIEWS,
    setView: function (n) { if (VIEWS[n]) jumpTo(VIEWS[n]); },
    act: AF.app.act,
    reset: reset,
    advance: function (secs) {
      var n = Math.round(secs * 60);
      for (var i = 0; i < n; i++) stepWorld(1 / 60);
      UI.update(sim); refreshHint(); syncButtons();
      if (AF.Modes) AF.Modes.update();
    },
    // 与真实帧循环同一套 dt 换算：raw 是墙上时间，AF.Speed 决定仿真走多快
    tick: function (raw, n) {
      n = n || 1;
      for (var i = 0; i < n; i++) {
        var dt = raw * (AF.Speed ? AF.Speed.value : 1);
        var k = Math.max(1, Math.ceil(dt / 0.05));
        for (var j = 0; j < k; j++) stepWorld(dt / k);
        if (AF.Modes) AF.Modes.update();
      }
    },
    // 把演示从头跑到尾（headless 验证用），返回每一镜的切换时刻
    demoRun: function (maxSecs) {
      var n = Math.round((maxSecs || 900) * 60), log = [], last = -1;
      for (var i = 0; i < n && AF.Demo.active; i++) {
        stepWorld(1 / 60);
        AF.Demo.tick(1 / 60, goal);
        if (AF.Hand && AF.Hand.tick) AF.Hand.tick(1 / 60);
        stepCamera(1 / 60);
        if (AF.Demo.idx !== last) { last = AF.Demo.idx; log.push(last + "@" + (i / 60).toFixed(1)); }
      }
      return { active: AF.Demo.active, idx: AF.Demo.idx, shots: log.join(" ") };
    },
    bench: function (n) {
      n = n || 60;
      for (var w = 0; w < 10; w++) { stepWorld(1 / 60); renderer.render(scene, camera); }
      var t0 = performance.now();
      for (var i = 0; i < n; i++) { stepWorld(1 / 60); renderer.render(scene, camera); }
      var ms = (performance.now() - t0) / n;
      var info = renderer.info;
      var out = {
        msPerFrame: +ms.toFixed(2),
        calls: info.render.calls,
        triangles: info.render.triangles,
        textures: info.memory.textures,
        geometries: info.memory.geometries,
        programs: info.programs ? info.programs.length : null
      };
      statsOn(true);
      statsPaint(Math.round(1000 / ms), ms);
      return out;
    },
    bbox: function (name) {
      var o = lab[name];
      if (!o) return null;
      o.updateWorldMatrix(true, true);
      var b = new THREE.Box3().setFromObject(o);
      return [b.min.x, b.min.y, b.min.z, b.max.x, b.max.y, b.max.z]
        .map(function (v) { return +v.toFixed(2); });
    },
    stats: function (on) { statsOn(on !== false); },
    state: function () {
      return {
        phase: sim.phase, T: +sim.T.toFixed(1), rate: sim.rate,
        nMnO2: +sim.nMnO2.toFixed(4), vSep: +(sim.vSep * 1000).toFixed(1),
        cock: sim.cockOpen, lamp: sim.lampOn, reacted: sim.reacted,
        leakChecked: sim.leakChecked, column: +sim.column.toFixed(2),
        collectFill: +sim.collectFill.toFixed(3), propFill: +sim.propFill.toFixed(3),
        fullTest: +sim.fullTest.toFixed(2),
        wet: +sim.wetBleach.toFixed(2), dry: +sim.dryBleach.toFixed(3),
        ki: +sim.kiBlue.toFixed(2), litmusRed: +sim.litmusRed.toFixed(2),
        naohLeft: +sim.naohLeft.toFixed(3), escape: sim.escape,
        shutOrderOk: sim.shutOrderOk, done: sim.done
      };
    }
  };

  frame();
})();
