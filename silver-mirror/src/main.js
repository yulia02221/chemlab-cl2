/* main.js — 场景、相机、交互、主循环（乙醛的银镜反应） */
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

  /* ------------------------------------------------ 背景通道（玻璃折射） */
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
  key.target.position.set(-4, 18, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = -62;
  key.shadow.camera.right = 52;
  key.shadow.camera.top = 52;
  key.shadow.camera.bottom = -30;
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

  // 铁架台
  addProxy(lab.stand, new THREE.CylinderGeometry(1.1, 1.1, 40, 10), G.rodX, 21.0, 0, "stand", 4);
  addProxy(lab.stand, new THREE.BoxGeometry(G.baseW, 2.2, G.baseD), G.baseCX, 1.1, 0, "stand", 6);
  addProxy(lab.stand, new THREE.CylinderGeometry(5.6, 5.6, 0.9, 20), G.bathX, H.ringY, 0, "stand", 7);
  addProxy(lab.stand, new THREE.BoxGeometry(9.5, 2.0, 2.0), (G.rodX + G.bathX) / 2, H.clampY, 0, "stand", 5);

  // 水浴烧杯 / 酒精灯 / 灯帽
  addProxy(lab.beaker, new THREE.CylinderGeometry(4.3, 4.3, 9.8, 16), 0, 4.9, 0, "beaker", 8);
  addProxy(lab.lamp, new THREE.CylinderGeometry(3.8, 3.8, 9.2, 16), 0, 4.6, 0, "lamp", 5);
  addProxy(lab.lampCap, new THREE.CylinderGeometry(1.8, 1.8, 2.2, 12), 0, 1.0, 0, "lampCap", 4);

  // 试管架 / 试管 / 废液缸
  addProxy(lab.rack, new THREE.BoxGeometry(20, 8.8, 8), 0, 4.4, 0, "rack", 9);
  addProxy(lab.tube, new THREE.CylinderGeometry(1.0, 1.0, 18.0, 12), 0, 9.0, 0, "tube", 2);
  addProxy(lab.waste, new THREE.CylinderGeometry(2.9, 2.9, 8.8, 14), 0, 4.4, 0, "waste", 8);

  // 后排试剂瓶（组已放大 1.25，代理用局部坐标）
  ["naoh", "water", "agno3", "nh3", "cho", "hcl"].forEach(function (k) {
    addProxy(lab[k], new THREE.CylinderGeometry(2.2, 2.2, 10.4, 14), 0, 5.2, 0, k, 6);
  });
  // 胶头滴管：代理挂在胶帽和玻璃管上
  ["dropAg", "dropNH3", "dropCHO"].forEach(function (k) {
    addProxy(lab[k], new THREE.CylinderGeometry(0.6, 0.6, 12.0, 10), 0, 6.0, 0, k, 1);
    addProxy(lab[k], new THREE.SphereGeometry(1.25, 10, 8), 0, 13.2, 0, k, 0);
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

  // 决定"这一下按住的是谁"：最前面那件不能操作时，往后找一件能拖的手动器材
  function pickAct(clientX, clientY) {
    var id = pick(clientX, clientY);
    if (id && AF.Manual && AF.Manual.get(id)) return id;
    if (id && DRAGGABLE[id]) {
      var ap = AF.Assembly.get(id);
      if (ap && !ap.placed) return id;
    }
    var mid = pickFrom(clientX, clientY, function (pid) {
      return !!(AF.Manual && AF.Manual.get(pid));
    });
    return mid || id;
  }

  var NAME = {
    stand: "铁架台", beaker: "烧杯（水浴）", lamp: "酒精灯", lampCap: "酒精灯帽",
    rack: "试管架", tube: "试管", waste: "废液缸",
    naoh: "稀氢氧化钠溶液", water: "蒸馏水", agno3: "硝酸银溶液",
    nh3: "稀氨水", cho: "乙醛", hcl: "稀盐酸",
    dropAg: "胶头滴管（硝酸银）", dropNH3: "胶头滴管（稀氨水）", dropCHO: "胶头滴管（乙醛）",
    match: "火柴", matchbox: "火柴盒"
  };
  var INFO_OF = { dropAg: "dropAg", dropNH3: "dropNH3", dropCHO: "dropCHO" };

  /* -------------------------------------------------------------- labels */
  var LABELS = [
    { id: "stand",    text: "铁架台",             a: [-33.5, 43.0, 0],   side: "left",  dy: 0 },
    { id: "beaker",   text: "烧杯（水浴）",        a: [-24.6, 24.4, 0],   side: "left",  dy: 0 },
    { id: "lamp",     text: "酒精灯",             a: [-24.4, 5.5, 0],    side: "left",  dy: 0 },
    { id: "rack",     text: "试管架",             a: [-10.4, 9.6, 0],    side: "left",  dy: 0 },
    { id: "tube",     text: "试管",               a: [1.6, 15.0, 0],     side: "right", dy: 0 },
    { id: "waste",    text: "废液缸",             a: [23.4, 11.4, 0],    side: "right", dy: 0 },
    { id: "naoh",     text: "稀 NaOH",            a: [-30.0, 26.6, -22], side: "left",  dy: 0 },
    { id: "water",    text: "蒸馏水",             a: [-18.0, 26.6, -22], side: "left",  dy: 0 },
    { id: "agno3",    text: "硝酸银",             a: [-6.0, 26.6, -22],  side: "left",  dy: 0 },
    { id: "nh3",      text: "稀氨水",             a: [6.0, 26.6, -22],   side: "right", dy: 0 },
    { id: "cho",      text: "乙醛",               a: [18.0, 26.6, -22],  side: "right", dy: 0 },
    { id: "hcl",      text: "稀盐酸",             a: [30.0, 26.6, -22],  side: "right", dy: 0 }
  ];
  var LABEL_BIND = {
    stand: lab.stand, beaker: lab.beaker, lamp: lab.lamp, rack: lab.rack,
    tube: lab.tube, waste: lab.waste,
    naoh: lab.naoh, water: lab.water, agno3: lab.agno3,
    nh3: lab.nh3, cho: lab.cho, hcl: lab.hcl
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
      if (lo) {
        ax += lo.obj.position.x - lo.home.x;
        ay += lo.obj.position.y - lo.home.y;
        az += lo.obj.position.z - lo.home.z;
      }
      if (AF.Assembly) {
        var pr = AF.Assembly.get(L.id);
        if (pr && !pr.placed && pr.obj) {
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
  /* 相机距离按"整屏取景"给：两栏收起时 k = 1；两栏展开时 AF.Layout.k 会把相机拉远，
     让整屏取景的画面完整落在中间的空档里。 */
  var VIEWS = {
    overview: { az: 0, pol: 1.26, dist: 78, tx: -2, ty: 22, tz: -6 },
    parts:    { az: 0, pol: 1.12, dist: 100, tx: -2, ty: 13, tz: 12 },
    bath:     { az: 0, pol: 1.28, dist: 70, tx: -20, ty: 19, tz: 0 },
    rack:     { az: 0, pol: 1.30, dist: 43, tx: 0, ty: 10, tz: 0 },
    row:      { az: 0, pol: 1.22, dist: 77, tx: 0, ty: 19, tz: -22 },
    waste:    { az: 0, pol: 1.30, dist: 30, tx: 20, ty: 7, tz: 0 }
  };
  var cam = { az: 0, pol: 1.26, dist: 78, tx: -2, ty: 22, tz: -6 };
  var goal = { az: 0, pol: 1.26, dist: 78, tx: -2, ty: 22, tz: -6 };

  if (AF.Assembly) AF.Assembly.init(lab);

  var CAM_KEY = "af-cam-silver";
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
    if (e.button === 0 && !e.shiftKey && !seq.active) {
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
        goal.tz = AF.clamp(goal.tz, -30, 22);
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
          if (res === "far") AF.toast("再靠近一点，靠近目标位置会自动吸附");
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

  function seg(t, a, b) {
    var k = AF.clamp((t - a) / (b - a), 0, 1);
    return k * k * (3 - 2 * k);
  }

  /* ---------------------------------------------------------------- 手 */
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
    // 通用：抓住一件立着的器材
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
    // 握试剂瓶
    bottle: function (b) {
      if (!HAND.on()) return;
      AF.Hand.grip({
        obj: b, center: new V3(0, 3.9, 0),
        axis: new V3(0, -1, 0),
        forearm: new V3(0.7, 0, 0.71),
        radius: 2.81, profile: "wrap", hold: 1e9
      });
    },
    // 捏胶头滴管的胶帽
    dropper: function (d) {
      if (!HAND.on()) return;
      AF.Hand.grip({
        obj: d, center: new V3(0, 13.3, 0),
        axis: new V3(0, -1, 0),
        forearm: new V3(0.92, 0.10, 0.38),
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

  /* ============================================================ 动作序列
     底部按钮（标准模式的「演示这一步」）和自动演示都走这里；
     手动操作走下面 AF.Manual 的目标区，但调用的是同一批 sim 入口。 */
  var seq = { active: null, kind: "", t: 0, cfg: null, fired: false, snd: false, n: 0, acc: 0 };
  var lampSeq = null;
  var capOff = lab.lampCap.position.clone();
  var capOn = new THREE.Vector3(lab.lamp.position.x, lab.lamp.position.y + 8.2, lab.lamp.position.z);
  var capWant = 0, capK = 0, capFree = false, capOnLamp = true;
  var matchLit = false;
  var guardMemo = {};
  var ckpt = null, ckpts = {}, demoStep = null;
  var shakeK = 0, shakeT = 0;

  function say(t) { if (AF.toast) AF.toast(t); }
  function asmOK() { return !AF.Assembly || AF.Assembly.isComplete(); }
  function free() { return !AF.Modes || AF.Modes.getMode() === "explore"; }
  function P(x, y, z) { return new THREE.Vector3(x, y, z); }

  // 一次拖动里同一个动作只问一次守卫
  function tryGuard(key) {
    if (guardMemo[key] === undefined) guardMemo[key] = !AF.Modes || AF.Modes.guard(key);
    return guardMemo[key];
  }

  /* ---- 火柴盒 + 火柴 */
  var MATCHBOX = { x: G.matchX, z: G.matchZ };
  var matchbox = new THREE.Group();
  (function () {
    var box = new THREE.Mesh(AF.roundedBoxGeo(3.6, 2.3, 1.1 - AF.BEVEL, 0.12), M.wood);
    box.castShadow = true; box.receiveShadow = true;
    matchbox.add(box);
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

  addProxy(matchObj, new THREE.BoxGeometry(0.9, 4.3, 0.9), 0, 1.9, 0, "match", 0);
  addProxy(matchbox, new THREE.BoxGeometry(3.8, 1.4, 2.5), 0, 0.7, 0, "matchbox", 2);

  /* ---- 试剂瓶的磨口塞：倒药时取下来放在台面上，倒完再塞回去 */
  var REAGENT = {};
  ["naoh", "water", "hcl"].forEach(function (k) {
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
      stStart: new THREE.Vector3(b.position.x, b.position.y + prof[0][1] * 1.25, b.position.z),
      stRest: new THREE.Vector3(b.position.x + 4.4, b.position.y + rmax * 1.25, b.position.z + 1.6)
    };
  });

  /* ---- 倒药：瓶口对准目标（试管口 / 废液缸口） */
  var TUBE_MOUTH = P(G.rackX, H.tubeRackY + AF.TUBE_LEN, 0);       // 试管口（试管架上）
  var WASTE_MOUTH = P(G.wasteX, 11.0, 0);                            // 废液缸口
  var BOTTLE_H = 10.15 * 1.25;                                       // 瓶口到瓶底的高度
  function pourPose(fromX, target) {
    var dir = fromX > target.x + 0.5 ? 1 : -1;                       // 瓶子在目标右边就从右边倒
    var rz = -1.9 * dir;
    var mx = BOTTLE_H * Math.sin(1.9), my = BOTTLE_H * Math.cos(1.9);
    return {
      pos: P(target.x - mx * dir, target.y + 1.6 - my, 0),
      rot: { x: 0, y: 0, z: rz },
      mouth: P(target.x - 0.6 * dir, target.y + 1.5, 0)
    };
  }

  var POUR = {
    naoh:  { obj: lab.naoh,  guard: "wash",  target: TUBE_MOUTH,  sim: function () { return sim.addNaOH(); } },
    water: { obj: lab.water, guard: "rinse", target: TUBE_MOUTH,  sim: function () { return sim.addWater(); } },
    hcl:   { obj: lab.hcl,   guard: "hcl",   target: WASTE_MOUTH, sim: function () { return sim.treatWaste(); } },
    // 探索模式：稀盐酸倒进试管（把银氨溶液破坏掉）
    hclTube: { obj: lab.hcl, guard: null, target: TUBE_MOUTH, sim: function () { return sim.addHClToTube(); } }
  };
  Object.keys(POUR).forEach(function (k) {
    var c = POUR[k];
    c.kind = k === "hclTube" ? "hcl" : k;
    c.pose = pourPose(c.obj.position.x, c.target);
    c.to = c.target.clone().add(P(0, -1.2, 0));
  });

  /* ---- 试管的三种姿态：倒进废液缸 / 夹进水浴 / 振荡 */
  // 试管绕 z 转 -1.9 rad 后，管口在底端 +（18·sin1.9, 18·cos1.9）=（+17.03, −5.82）
  var TUBE_DUMP = {
    pos: P(G.wasteX - 17.83, WASTE_MOUTH.y + 7.62, 0),
    rot: { x: 0, y: 0, z: -1.9 }
  };
  var TUBE_BATH = { pos: P(G.bathX, H.tubeBathY, 0), rot: { x: 0, y: 0, z: 0 } };
  var TUBE_REST = { pos: lab.tube.position.clone(), rot: { x: 0, y: 0, z: 0 } };

  /* ---- 滴管在试管口上方的位置 */
  var DROP_POSE = { pos: P(G.rackX, H.tubeRackY + AF.TUBE_LEN + 1.5, 0), rot: { x: 0, y: 0, z: 0 } };
  var DROP_RATE = { ag: 3.2, nh3: 1.7, cho: 1.7 };      // 滴 / 秒
  var DROP_KIND = { dropAg: "ag", dropNH3: "nh3", dropCHO: "cho" };
  var DROP_GUARD = { ag: "agno3", nh3: "nh3", cho: "cho" };
  var DROP_OF = { ag: lab.dropAg, nh3: lab.dropNH3, cho: lab.dropCHO };

  function startSeq(kind, cfg) {
    if (seq.active) return false;
    seq.active = kind;
    seq.kind = kind;
    seq.cfg = cfg || null;
    seq.t = 0; seq.fired = false; seq.snd = false; seq.n = 0; seq.acc = 0;
    seq.done = false; seq.tStop = undefined;
    AF.UI.hideInfo();
    return true;
  }
  function endSeq() {
    seq.active = null; seq.cfg = null;
    vfx.setStream(null);
    if (AF.Sound) AF.Sound.stopPour();
    HAND.off();
    // 试剂瓶、试管、滴管都回到原位
    Object.keys(REAGENT).forEach(function (k) {
      var R = REAGENT[k];
      R.bottle.position.copy(R.home);
      R.bottle.rotation.copy(R.homeRot);
      R.rest.visible = false;
      R.stopper.visible = true;
    });
    if (!sim.inBath) {
      lab.tube.position.copy(TUBE_REST.pos);
      lab.tube.rotation.set(0, 0, 0);
    }
    ["dropAg", "dropNH3", "dropCHO"].forEach(function (k) {
      if (AF.Manual && AF.Manual.owns(k)) return;
      lab[k].position.set(lab[k].userData.home.x, lab[k].userData.home.y, lab[k].userData.home.z);
      lab[k].rotation.set(0, 0, 0);
    });
    shakeK = 0;
  }

  /* ---- 动作入口（按钮 / 演示） */
  function doPour(kind) {
    var c = POUR[kind];
    if (!c || seq.active) return false;
    if (c.guard && AF.Modes && !AF.Modes.guard(c.guard)) return false;
    if (!startSeq("pour", c)) return false;
    if (HAND.on()) HAND.bottle(c.obj);
    if (AF.Sound) AF.Sound.clink(0.07);
    refreshHint();
    return true;
  }

  function doDump() {
    if (seq.active) return false;
    if (AF.Modes && !AF.Modes.guard("dump")) return false;
    if (sim.vTube <= 1e-9) return false;
    if (!startSeq("dump", TUBE_DUMP)) return false;
    sim.setBath(false);
    if (HAND.on()) HAND.part(lab.tube);
    if (AF.Sound) AF.Sound.clink(0.07);
    refreshHint();
    return true;
  }

  function doShake() {
    if (seq.active) return false;
    if (AF.Modes && !AF.Modes.guard("shake")) return false;
    if (sim.vTube <= 1e-9) return false;
    if (!startSeq("shake", null)) return false;
    if (HAND.on()) HAND.part(lab.tube);
    if (AF.Sound) AF.Sound.clink(0.05);
    refreshHint();
    return true;
  }

  // v = "end"：滴到沉淀恰好溶解为止；v = 数字：滴这么多滴
  function doDrip(kind, v) {
    if (seq.active) return false;
    if (AF.Modes && !AF.Modes.guard(DROP_GUARD[kind])) return false;
    if (!startSeq("drip", { kind: kind, v: v })) return false;
    if (HAND.on()) HAND.dropper(DROP_OF[kind]);
    if (AF.Sound) AF.Sound.clink(0.05);
    refreshHint();
    return true;
  }

  function doBath(inBath) {
    if (seq.active) return false;
    if (AF.Modes && !AF.Modes.guard(inBath ? "bath" : "unbath")) return false;
    if (!startSeq(inBath ? "bath" : "unbath", null)) return false;
    if (HAND.on()) HAND.part(lab.tube);
    if (AF.Sound) AF.Sound.clink(0.07);
    refreshHint();
    return true;
  }

  function doLamp(v) {
    if (seq.active || lampSeq) return false;
    var want = v === undefined ? !sim.lampOn : !!v;
    if (want === sim.lampOn) return false;
    if (AF.Modes && !AF.Modes.guard("lamp")) return false;
    capFree = false;
    capK = capOnLamp ? 0 : 1;
    capWant = want ? 1 : 0;
    capOnLamp = !want;
    lampSeq = { want: want, t: 0, stage: 0 };
    HAND.cap();
    if (AF.Sound) AF.Sound.click();
    refreshHint();
    return true;
  }

  /* ---- 每帧：把正在演的动作推进 */
  function stepSeq(dt) {
    if (!capFree) {
      capK = AF.damp(capK, capWant, 4.2, dt);
      var e = capK * capK * (3 - 2 * capK);
      lab.lampCap.position.lerpVectors(capOn, capOff, e);
      lab.lampCap.position.y += Math.sin(Math.PI * e) * 2.8;
    }

    if (lampSeq) {
      lampSeq.t += dt;
      if (lampSeq.stage === 0 && lampSeq.t >= 1.05) {
        if (!lampSeq.want) { sim.setLamp(false); HAND.off(); lampSeq = null; refreshHint(); return; }
        lampSeq.stage = 1;
        HAND.match();
      }
      if (lampSeq.stage === 1 && lampSeq.t >= 1.85) { sim.setLamp(true); lampSeq = null; refreshHint(); }
    }

    if (!seq.active) return;
    seq.t += dt;
    var t = seq.t, c = seq.cfg, k, o;

    if (seq.kind === "pour") {
      var R = REAGENT[c.kind];
      // 瓶塞：取出 → 放到台面；倒完 → 塞回瓶口
      var ks = seg(t, 0.0, 0.75) * (1 - seg(t, 3.75, 4.5));
      R.rest.visible = ks > 0.001;
      R.stopper.visible = ks <= 0.001;
      R.rest.position.lerpVectors(R.stStart, R.stRest, ks);
      R.rest.position.y += Math.sin(Math.PI * ks) * 3.2;
      R.rest.rotation.z = (Math.PI / 2) * ks;

      var kb = seg(t, 0.6, 1.5) * (1 - seg(t, 3.0, 3.9));
      o = R.bottle;
      o.position.set(
        AF.lerp(R.home.x, c.pose.pos.x, kb),
        AF.lerp(R.home.y, c.pose.pos.y, kb) + Math.sin(Math.PI * kb) * 2.6,
        AF.lerp(R.home.z, c.pose.pos.z, kb));
      o.rotation.set(0, R.homeRot.y * (1 - kb), c.pose.rot.z * kb);

      if (t > 1.5 && t < 3.0) {
        vfx.setStream(c.pose.mouth, c.to);
        if (AF.Sound && !seq.snd) { AF.Sound.startPour(0.10); seq.snd = true; }
      } else {
        vfx.setStream(null);
        if (seq.snd) { AF.Sound.stopPour(); seq.snd = false; }
      }
      if (!seq.fired && t >= 1.9) { seq.fired = true; c.sim(); }
      if (t >= 4.6) { endSeq(); refreshHint(); }
      return;
    }

    if (seq.kind === "dump") {
      var kd = seg(t, 0.0, 1.3) * (1 - seg(t, 3.0, 4.0));
      o = lab.tube;
      o.position.lerpVectors(TUBE_REST.pos, TUBE_DUMP.pos, kd);
      o.position.y += Math.sin(Math.PI * kd) * 3.0;
      o.rotation.set(0, 0, TUBE_DUMP.rot.z * kd);
      if (t > 1.2 && t < 3.0) {
        var mouth = P(o.position.x + AF.TUBE_LEN * Math.sin(-TUBE_DUMP.rot.z * kd),
                       o.position.y + AF.TUBE_LEN * Math.cos(TUBE_DUMP.rot.z * kd), 0);
        vfx.setStream(mouth, P(G.wasteX, WASTE_MOUTH.y - 2.0, 0));
        if (AF.Sound && !seq.snd) { AF.Sound.startPour(0.08); seq.snd = true; }
      } else {
        vfx.setStream(null);
        if (seq.snd) { AF.Sound.stopPour(); seq.snd = false; }
      }
      if (!seq.fired && t >= 1.7) {
        seq.fired = true;
        if (sim.dump() && AF.Sound) AF.Sound.contact("glass", 0.3);
      }
      if (t >= 4.2) { endSeq(); refreshHint(); }
      return;
    }

    if (seq.kind === "shake") {
      o = lab.tube;
      shakeT += dt;
      var amp = Math.sin(Math.PI * AF.clamp(t / 2.2, 0, 1));
      shakeK = amp;
      o.rotation.z = Math.sin(shakeT * 17.0) * 0.11 * amp;
      o.position.x = TUBE_REST.pos.x + Math.sin(shakeT * 17.0) * 0.9 * amp;
      if (!seq.fired && t >= 0.5) { seq.fired = true; sim.shake(); }
      if (t >= 2.2) { endSeq(); refreshHint(); }
      return;
    }

    if (seq.kind === "drip") {
      var kind = c.kind, d = DROP_OF[kind];
      var kd2 = seg(t, 0.0, 0.9);
      o = d;
      o.position.lerpVectors(d.userData.home, DROP_POSE.pos, kd2);
      o.position.y += Math.sin(Math.PI * kd2) * 3.0;
      o.rotation.set(0, 0, 0);
      if (t >= 0.9 && !seq.done) {
        seq.acc += DROP_RATE[kind] * dt;
        while (seq.acc >= 1) {
          seq.acc -= 1;
          var ok = kind === "ag" ? sim.dropAg() : kind === "nh3" ? sim.dropNH3() : sim.dropCHO();
          if (!ok) { seq.acc = 0; seq.done = true; break; }   // 滴管空了：收工
          seq.n++;
          var th = sim.tubeHeight();
          vfx.spawnDrop(
            P(o.position.x, o.position.y - 0.1, o.position.z),
            P(G.rackX, H.tubeRackY + Math.max(0.2, th), 0), 0.23, 0.36);
          if (AF.Sound) AF.Sound.squeeze();
          // 氨水：滴到沉淀恰好溶解就停
          if (kind === "nh3" && c.v === "end" && sim.precip <= 1e-12 && sim.nComplex > 0) {
            seq.acc = 0;
            seq.done = true;
            break;
          }
          if (typeof c.v === "number" && seq.n >= c.v) { seq.acc = 0; seq.done = true; break; }
        }
      }
      if (seq.done && t > 0.9) {
        var kr = seg(t, seq.tStop === undefined ? (seq.tStop = t) : seq.tStop, (seq.tStop || t) + 0.8);
        o.position.lerpVectors(DROP_POSE.pos, d.userData.home, kr);
        o.position.y += Math.sin(Math.PI * kr) * 3.0;
        if (kr >= 1) { seq.done = false; seq.tStop = undefined; endSeq(); refreshHint(); }
      }
      return;
    }

    if (seq.kind === "bath" || seq.kind === "unbath") {
      var into = seq.kind === "bath";
      var A0 = into ? TUBE_REST : TUBE_BATH;
      var A1 = into ? TUBE_BATH : TUBE_REST;
      var kb2 = seg(t, 0.0, 2.2);
      o = lab.tube;
      o.position.lerpVectors(A0.pos, A1.pos, kb2);
      o.position.y += Math.sin(Math.PI * kb2) * (into ? 9.0 : 12.0);
      o.rotation.set(0, 0, 0);
      if (!seq.fired && t >= 2.0) {
        seq.fired = true;
        sim.setBath(into);
        if (AF.Sound) AF.Sound.contact("metal", 0.5);
        if (into) say("铁夹夹住了试管：底部悬在热水里");
        else say("试管取出来了");
      }
      if (t >= 2.4) { endSeq(); refreshHint(); }
      return;
    }
  }

  /* ============================================================ 手动操作 */
  AF.Manual.init({ camera: camera, toast: say, sound: AF.Sound });
  AF.Manual.onGrabStart = function () { guardMemo = {}; demoStep = null; };

  // 台面上摆着的东西：拖着别的器材经过时，矮的抬起来越过，高的挡住并出声
  AF.Manual.addBlocker({ x: G.bathX, z: 0, r: 4.4, top: H.beakerY + 9.8, mat: "glass" });
  var rackBlocker = AF.Manual.addBlocker({ x: G.rackX, z: 0, r: 9.0, top: 9.0, mat: "wood" });
  AF.Manual.addBlocker({ x: G.wasteX, z: 0, r: 3.0, top: 11.2, mat: "glass" });
  AF.Manual.addBlocker({ x: G.capX, z: G.capZ, r: 1.9, top: 2.3, mat: "glass" });
  AF.Manual.addBlocker({ x: MATCHBOX.x, z: MATCHBOX.z, r: 2.3, top: 1.2, mat: "paper" });
  G.bottleX.forEach(function (x) {
    AF.Manual.addBlocker({ x: x, z: G.rowZ, r: 3.0, top: G.rowY + 12.8, mat: "glass" });
  });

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

  /* ---- 火柴：先在磷面上划着，再凑到灯芯上 */
  var wickAt = P(lab.lamp.position.x, lab.lamp.position.y + AF.LAMP_WICK_Y + 0.3, lab.lamp.position.z);
  var wickPose = P(lab.lamp.position.x - 1.68, lab.lamp.position.y + AF.LAMP_WICK_Y - 2.77, lab.lamp.position.z);
  AF.Manual.add({
    id: "match", kind: "carry", obj: matchObj, mat: "wood", r: 0.7, minY: 0.1,
    carryZ: MATCHBOX.z,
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
    ]
  });

  /* ---- 试剂瓶：拖到试管口 / 废液缸口上方，按住不动就开始倒 */
  function mPourHold(kind, t, cfg) {
    var c = cfg, R = REAGENT[kind];
    var ks = seg(t, 0.0, 0.6);
    R.rest.visible = ks > 0.001;
    R.stopper.visible = ks <= 0.001;
    R.rest.position.lerpVectors(R.stStart, R.stRest, ks);
    R.rest.position.y += Math.sin(Math.PI * ks) * 3.2;
    R.rest.rotation.z = (Math.PI / 2) * ks;
    var on = t > 0.75 && t < 2.5;
    if (on) {
      vfx.setStream(c.pose.mouth, c.to);
      if (AF.Sound && !mPourSnd) { AF.Sound.startPour(0.10); mPourSnd = true; }
    } else if (mPourSnd) {
      vfx.setStream(null);
      AF.Sound.stopPour();
      mPourSnd = false;
    }
    if (!mPourFired && t >= 1.3) {
      mPourFired = true;
      if (c.sim() && c.done) c.done();
    }
  }
  var mPourFired = false, mPourSnd = false, mPourT = 0, mPourKind = null;
  function stopManualPour() {
    var R = REAGENT[mPourKind];
    if (R) {
      R.rest.visible = false;
      R.stopper.visible = true;
      R.bottle.position.copy(R.home);
      R.bottle.rotation.copy(R.homeRot);
    }
    vfx.setStream(null);
    if (AF.Sound) AF.Sound.stopPour();
    mPourFired = false; mPourSnd = false; mPourT = 0; mPourKind = null;
  }

  ["naoh", "water", "hcl"].forEach(function (k) {
    var c = POUR[k], R = REAGENT[k];
    var zones = [{
      id: "pour", at: c.target.clone(), r: 5.5,
      pose: { pos: c.pose.pos, rot: { x: 0, y: 0, z: c.pose.rot.z } },
      enter: function () {
        if (k === "naoh" && sim.naohWashed) { say("碱液已经倒过了"); return false; }
        if (k === "water" && sim.rinsed) { say("蒸馏水已经倒过了"); return false; }
        if (k === "hcl" && sim.wasteTreated) { say("废液已经处理过了"); return false; }
        if (k === "hcl") return tryGuard("hcl");
        return tryGuard(c.guard);
      },
      hold: function (z, dt, t) {
        if (mPourKind !== k) { mPourKind = k; mPourT = 0; mPourFired = false; }
        mPourT += dt;
        mPourHold(k, mPourT, c);
      },
      leave: function () { stopManualPour(); }
    }];

    // 探索模式：倒进错误的容器。仿真照做，后果自己出来。
    var wrong = null;
    if (k === "hcl") wrong = POUR.hclTube;
    else wrong = {
      kind: k, pose: pourPose(c.obj.position.x, WASTE_MOUTH),
      to: WASTE_MOUTH.clone().add(P(0, -1.2, 0)),
      sim: function () { return sim.dump(); },
      done: function () {
        say("药品倒进了废液缸：拿不回来了");
        if (AF.Modes) AF.Modes.event("WRONG_CONTAINER", c.guard);
      }
    };
    zones.push({
      id: "wrong", at: WASTE_MOUTH.clone(), r: 5.5,
      pose: { pos: wrong.pose.pos, rot: { x: 0, y: 0, z: wrong.pose.rot.z } },
      enter: function () {
        if (!free()) return false;
        if (k === "hcl") {
          if (sim.nAg <= 0) { say("试管里没有银氨溶液"); return false; }
          return true;
        }
        if (k === "naoh" && sim.naohWashed) { say("碱液已经用过了"); return false; }
        if (k === "water" && sim.rinsed) { say("蒸馏水已经用过了"); return false; }
        return true;
      },
      hold: function (z, dt, t) {
        if (mPourKind !== k) { mPourKind = k; mPourT = 0; mPourFired = false; }
        mPourT += dt;
        mPourHold(k, mPourT, wrong);
      },
      leave: function () { stopManualPour(); }
    });

    AF.Manual.add({
      id: k, kind: "carry", obj: R.bottle, mat: "glass", r: 3.0, carryZ: G.rowZ,
      enabled: asmOK,
      rest: function () { return { pos: R.home, rot: R.homeRot }; },
      onGrab: function () { if (AF.Sound) AF.Sound.clink(0.07); },
      zones: zones
    });
  });

  /* ---- 试管：拖到废液缸口倒掉 / 拖到烧杯口夹进水浴 / 原地左右拖动振荡 */
  var tubeShake = { acc: 0, lastX: 0, lastY: 0, done: false };
  AF.Manual.add({
    id: "tube", kind: "carry", obj: lab.tube, mat: "glass", r: 1.2, carryZ: 0,
    enabled: asmOK,
    rest: function () {
      return sim.inBath ? { pos: TUBE_BATH.pos, rot: TUBE_BATH.rot } : { pos: TUBE_REST.pos, rot: TUBE_REST.rot };
    },
    onGrab: function () {
      if (AF.Sound) AF.Sound.clink(0.06);
      if (sim.inBath) {
        sim.setBath(false);
        say("铁夹松开了");
      }
      rackBlocker.off = true;          // 试管本来就插在架子里，不能被架子顶起来
      tubeShake.acc = 0; tubeShake.done = false;
      tubeShake.lastX = lab.tube.position.x; tubeShake.lastY = lab.tube.position.y;
    },
    onRelease: function () { rackBlocker.off = false; },
    zones: [
      {
        id: "dump", at: P(G.wasteX, WASTE_MOUTH.y + 1.0, 0), r: 5.5,
        pose: { pos: TUBE_DUMP.pos, rot: TUBE_DUMP.rot },
        enter: function (z) {
          z._done = false;
          if (sim.vTube <= 1e-9) { say("试管是空的，没有可倒的液体"); return false; }
          return tryGuard("dump");
        },
        hold: function (z, dt, t) {
          if (z._done || t < 1.1) return;
          z._done = true;
          var o = lab.tube;
          var mouth = P(o.position.x + AF.TUBE_LEN * Math.sin(-TUBE_DUMP.rot.z),
                         o.position.y + AF.TUBE_LEN * Math.cos(TUBE_DUMP.rot.z), 0);
          vfx.setStream(mouth, P(G.wasteX, WASTE_MOUTH.y - 2.0, 0));
          if (sim.dump()) {
            if (AF.Sound) { AF.Sound.startPour(0.08); }
            say("倒进了废液缸");
          }
        },
        leave: function () { vfx.setStream(null); if (AF.Sound) AF.Sound.stopPour(); }
      },
      {
        id: "bath", at: P(G.bathX, H.beakerY + AF.BK_H + 1.5, 0), r: 5.5,
        pose: { pos: TUBE_BATH.pos, rot: TUBE_BATH.rot },
        enter: function () {
          if (sim.inBath) return false;
          if (!tryGuard("bath")) return false;
          return true;
        },
        hold: function (z, dt, t) {
          if (z._done || t < 0.5) return;
          z._done = true;
          sim.setBath(true);
          if (AF.Sound) AF.Sound.contact("metal", 0.5);
          say("铁夹夹住了试管：底部悬在热水里");
        },
        release: function () { return true; }
      },
      {
        id: "shake", at: TUBE_REST.pos.clone().add(P(0, 6, 0)), r: 7.5,
        enter: function (z) {
          z._done = false;
          if (sim.vTube <= 1e-9) { say("试管是空的，振荡没有意义"); return false; }
          return tryGuard("shake");
        },
        hold: function (z, dt, t) {
          if (z._done) return;
          var o = lab.tube;
          tubeShake.acc += Math.abs(o.position.x - tubeShake.lastX) + Math.abs(o.position.y - tubeShake.lastY);
          tubeShake.lastX = o.position.x; tubeShake.lastY = o.position.y;
          if (tubeShake.acc > 9) {
            z._done = true;
            if (sim.shake()) {
              shakeT = 0;
              say(sim.inBath && sim.T > 40 ? "加热时振荡：银镜会被晃散" : "振荡均匀");
              if (sim.inBath && sim.T > 40 && AF.Modes && !AF.Modes.silent) AF.Modes.event("SHAKE_IN_BATH", "shake");
            }
          }
        }
      }
    ]
  });

  /* ---- 胶头滴管：拖到试管口上方按住就滴；拖回自己的瓶里插好 */
  ["dropAg", "dropNH3", "dropCHO"].forEach(function (id) {
    var kind = DROP_KIND[id], d = lab[id];
    var home = d.position.clone();
    d.userData.home = home;
    var acc = { v: 0 };
    AF.Manual.add({
      id: id, kind: "carry", obj: d, mat: "rubber", r: 0.8, carryZ: G.rowZ,
      enabled: asmOK,
      rest: function () { return { pos: home, rot: { x: 0, y: 0, z: 0 } }; },
      onGrab: function () {
        if (AF.Sound) AF.Sound.clink(0.05);
        acc.v = 0;
        if (HAND.on()) HAND.dropper(d);
      },
      zones: [
        {
          id: "tube", at: P(G.rackX, TUBE_MOUTH.y + 0.6, 0), r: 5.0,
          pose: { pos: DROP_POSE.pos, rot: DROP_POSE.rot },
          enter: function (z) {
            z._ok = tryGuard(DROP_GUARD[kind]);
            z._empty = false;
            z._warned = false;
            z._over = false;
            return z._ok;
          },
          hold: function (z, dt, t) {
            if (t < 0.45 || z._empty) return;
            acc.v += DROP_RATE[kind] * dt;
            while (acc.v >= 1) {
              acc.v -= 1;
              var ok = kind === "ag" ? sim.dropAg() : kind === "nh3" ? sim.dropNH3() : sim.dropCHO();
              if (!ok) { acc.v = 0; z._empty = true; say("滴管里的液体滴完了"); break; }
              var th = sim.tubeHeight();
              vfx.spawnDrop(
                P(d.position.x, d.position.y - 0.1, d.position.z),
                P(G.rackX, H.tubeRackY + Math.max(0.2, th), 0), 0.23, 0.36);
              if (AF.Sound) AF.Sound.squeeze();
              // 氨水：沉淀恰好溶解时提醒一次
              if (kind === "nh3" && sim.precip <= 1e-12 && sim.nComplex > 0 && !z._warned) {
                z._warned = true;
                say("沉淀恰好溶解：再滴就过量了");
              }
              if (kind === "nh3" && sim.nh3Over() > 0.2 && !z._over) {
                z._over = true;
                if (AF.Modes && !AF.Modes.silent) AF.Modes.event("NH3_OVER", "nh3");
              }
            }
          },
          leave: function () { acc.v = 0; }
        },
        {
          id: "bottle", at: P(home.x, home.y + 8.0, home.z), r: 4.5,
          pose: { pos: home, rot: { x: 0, y: 0, z: 0 } },
          release: function () { return true; }
        },
        {
          id: "waste", at: P(G.wasteX, WASTE_MOUTH.y + 0.6, 0), r: 4.5,
          pose: { pos: P(G.wasteX, WASTE_MOUTH.y + 1.6, 0), rot: { x: 0, y: 0, z: 0 } },
          enter: function () {
            if (!free()) return false;
            return true;
          },
          hold: function (z, dt, t) {
            if (t < 0.45) return;
            acc.v += DROP_RATE[kind] * dt;
            while (acc.v >= 1) {
              acc.v -= 1;
              if (!sim.dropToWaste(kind)) { acc.v = 0; break; }
              vfx.spawnDrop(
                P(d.position.x, d.position.y - 0.1, d.position.z),
                P(G.wasteX, WASTE_MOUTH.y - 1.5, 0), 0.23, 0.36);
              if (AF.Sound) AF.Sound.squeeze();
              if (!z._w) {
                z._w = true;
                say("药品滴进了废液缸：拿不回来了");
                if (AF.Modes) AF.Modes.event("WRONG_CONTAINER", DROP_GUARD[kind]);
              }
            }
          },
          leave: function () { acc.v = 0; }
        }
      ]
    });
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

  function markDemo() { demoStep = AF.Modes ? AF.Modes.stepIndex() : 0; }

  function resetStep() {
    var i = demoStep !== null ? demoStep : (ckpt ? ckpt.step : 0);
    var c = ckpts[i] || ckpt;
    if (!c) return;
    demoStep = null;
    if (AF.Demo && AF.Demo.isActive()) AF.Demo.stop();
    seq.active = null;
    lampSeq = null;
    stopManualPour();
    HAND.off();
    AF.Manual.reset();
    sim.restore(c.sim);
    if (AF.Assembly && c.asm) AF.Assembly.restore(c.asm);
    capFree = false; capOnLamp = c.cap;
    capWant = capOnLamp ? 0 : 1; capK = capWant;
    matchLit = false;
    shakeK = 0;
    endSeq();
    vfx.reset();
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
    wash: $("btn-wash"), shake: $("btn-shake"), dump: $("btn-dump"), rinse: $("btn-rinse"),
    agno3: $("btn-agno3"), nh3: $("btn-nh3"), cho: $("btn-cho"),
    lamp: $("btn-lamp"), bath: $("btn-bath"), unbath: $("btn-unbath"), hcl: $("btn-hcl"),
    step: $("btn-step"), demo: $("btn-demo"), reset: $("btn-reset")
  };
  btn.wash.addEventListener("click", function () { markDemo(); doPour("naoh"); });
  btn.shake.addEventListener("click", function () { markDemo(); doShake(); });
  btn.dump.addEventListener("click", function () { markDemo(); doDump(); });
  btn.rinse.addEventListener("click", function () { markDemo(); doPour("water"); });
  btn.agno3.addEventListener("click", function () { markDemo(); doDrip("ag"); });
  btn.nh3.addEventListener("click", function () { markDemo(); doDrip("nh3", "end"); });
  btn.cho.addEventListener("click", function () { markDemo(); doDrip("cho"); });
  btn.lamp.addEventListener("click", function () { markDemo(); doLamp(); });
  btn.bath.addEventListener("click", function () { markDemo(); doBath(true); });
  btn.unbath.addEventListener("click", function () { markDemo(); doBath(false); });
  btn.hcl.addEventListener("click", function () { markDemo(); doPour("hcl"); });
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

  function nextAction() {
    if (seq.active || lampSeq) return null;
    if (AF.Assembly && !AF.Assembly.isComplete()) return null;
    if (sim.clean < 2) {
      if (!sim.naohWashed) return "wash";
      if (sim.vTube > 1e-9 && !sim.rinsed) return "shake";
      if (sim.vTube > 1e-9) return "dump";
      if (!sim.rinsed) return "rinse";
      return "dump";
    }
    if (!sim.agAdded || sim.dropFill.ag > 0.03) return "agno3";
    if (sim.precip > 1e-12 || sim.nComplex <= 0) return "nh3";
    if (!sim.choAdded || sim.dropFill.cho > 0.03) return "cho";
    if (!sim.shook) return "shake";
    if (!sim.inBath) return sim.lampOn ? "bath" : "lamp";
    if (!sim.reactDone) return null;
    if (sim.inBath) return "unbath";
    if (sim.lampOn) return "lamp";
    if (!sim.wasteTreated) return "hcl";
    return null;
  }

  var ACT_KEYS = ["wash", "shake", "dump", "rinse", "agno3", "nh3", "cho",
                  "lamp", "bath", "unbath", "hcl"];

  function syncButtons() {
    var na = nextAction();
    var allow = AF.Modes ? AF.Modes.acts() : null;
    btn.lamp.textContent = sim.lampOn ? "熄灭酒精灯" : "点燃酒精灯";
    btn.bath.textContent = "放入水浴";
    btn.unbath.textContent = "取出试管";
    btn.dump.disabled = !!seq.active || sim.vTube <= 1e-9;
    btn.shake.disabled = !!seq.active || sim.vTube <= 1e-9;
    btn.wash.disabled = !!seq.active || sim.naohWashed;
    btn.rinse.disabled = !!seq.active || sim.rinsed;
    btn.agno3.disabled = !!seq.active || sim.dropFill.ag < 0.03;
    btn.nh3.disabled = !!seq.active || !sim.agAdded || sim.dropFill.nh3 < 0.03 ||
      (sim.precip <= 1e-12 && sim.nComplex > 0);
    btn.cho.disabled = !!seq.active || sim.dropFill.cho < 0.03 || sim.precip > 1e-12;
    btn.lamp.disabled = !!seq.active;
    btn.bath.disabled = !!seq.active || sim.inBath;
    btn.unbath.disabled = !!seq.active || !sim.inBath;
    btn.hcl.disabled = !!seq.active || sim.wasteTreated;

    ACT_KEYS.forEach(function (k) {
      btn[k].classList.toggle("btn-primary", na === k);
      btn[k].classList.toggle("btn-ghost", na !== k);
      btn[k].hidden = !!(allow && allow.indexOf(k) < 0);
    });
    var std = !AF.Modes || AF.Modes.getMode() === "standard";
    $("ag-cap").hidden = !std;
    btn.step.hidden = !std;
    btn.step.textContent = demoStep !== null ? "重做这一步" : "重置这一步";
    if (AF.Layout) AF.Layout.measure();
  }

  var PART_NAME = {
    beaker: "烧杯", lamp: "酒精灯", tube: "试管",
    dropAg: "硝酸银滴管", dropNH3: "稀氨水滴管", dropCHO: "乙醛滴管"
  };

  function refreshHint() {
    var t = "";
    var explore = !!(AF.Modes && AF.Modes.getMode() === "explore");
    if (AF.Assembly && !AF.Assembly.isComplete()) {
      var n = AF.Assembly.nextNeeded();
      t = n
        ? "把台面上的零件拖到装置里。下一件：<b>" + (PART_NAME[n.id] || n.id) + "</b>（靠近目标位置会自动吸附）。"
        : "装置还没装完，继续把台面上的零件拖到位置。";
    } else if (seq.active) {
      t = seq.kind === "pour" ? "正在倒药……"
        : seq.kind === "dump" ? "把试管里的液体倒进废液缸。"
        : seq.kind === "shake" ? "振荡试管……"
        : seq.kind === "drip" ? "滴管正在逐滴加入。"
        : seq.kind === "bath" ? "把试管夹进水浴。"
        : "把试管从水浴里取出来。";
    } else if (explore) {
      t = "探索模式：自己动手。按住器材并拖动就能操作；忘了怎么做，切到标准模式看一遍演示。";
    } else if (sim.reactDone) {
      if (sim.inBath || sim.lampOn) {
        t = "银镜长出来了。结束实验：<b>先把试管从水浴里取出来</b>，再把灯帽盖回酒精灯上熄灯。";
      } else if (!sim.wasteTreated) {
        t = "最后一步：按住「稀盐酸」瓶拖到废液缸口上方，把盐酸倒进去，破坏残留的银氨溶液。";
      } else {
        t = sim.mirrorOk()
          ? "实验完成：试管内壁是一层光亮的银镜。"
          : "实验做完了，但没有得到光亮的银镜：管壁发黑，溶液里有黑色银粉。";
      }
    } else if (sim.clean < 2) {
      t = "第一步：洗涤试管。按住「氢氧化钠」瓶拖到试管口上方倒入，按住试管左右拖动振荡，再拖到废液缸口倒掉；然后用「蒸馏水」重复一遍。";
    } else if (!sim.agAdded || sim.dropFill.ag > 0.03) {
      t = "第二步：按住「硝酸银」瓶口上的胶头滴管，拖到试管口正上方按住，把 1 mL 溶液滴进去。";
    } else if (sim.precip > 1e-12 || sim.nComplex <= 0) {
      t = "第三步：按住「稀氨水」的胶头滴管拖到试管口上方按住，逐滴加入，看到棕黑色沉淀刚刚消失就松手。";
    } else if (!sim.choAdded || sim.dropFill.cho > 0.03) {
      t = "第四步：按住「乙醛」的胶头滴管拖到试管口上方按住，把 3 滴乙醛滴进去。";
    } else if (!sim.shook) {
      t = "按住试管左右拖动，把乙醛和银氨溶液振荡均匀。";
    } else if (!sim.inBath && !sim.lampOn) {
      t = "第五步：水浴加热。取下灯帽，划火柴点燃酒精灯，把烧杯里的水烧热。";
    } else if (!sim.inBath) {
      t = "水温升到 55 ℃ 以上后，按住试管拖到烧杯口上方，铁夹会把它夹住悬在热水里。";
    } else if (!sim.reactDone) {
      t = "银镜反应正在进行：保持水浴 60~80 ℃（不沸腾），试管静置不要振荡。数据页里能看到银镜覆盖度往上涨。";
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
        AF.Demo.start();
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
    seq.active = null;
    lampSeq = null;
    capWant = 0; capK = 0;
    capFree = false; capOnLamp = true;
    HAND.off();
    stopManualPour();
    if (AF.Manual) AF.Manual.reset();
    matchLit = false;
    shakeK = 0;
    sim.reset();
    endSeq();
    if (AF.Assembly) {
      if (!keepAsm) AF.Assembly.setInitial(AF.Assembly.initial);
    }
    vfx.reset();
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
    hand: function (k) { if (k === "off") HAND.off(); },
    busy: function () {
      return !!seq.active || !!lampSeq ||
        !!(AF.Assembly && AF.Assembly.isBusy && AF.Assembly.isBusy());
    },
    focus: function (x, y, z, r, az, pol) {
      goal.tx = x; goal.ty = y; goal.tz = z;
      goal.dist = AF.clamp(r * 3.1, 44, 240);
      goal.az = az === undefined ? goal.az : az;
      goal.pol = pol === undefined ? goal.pol : pol;
    },
    act: function (k, v) {
      if (k === "wash") return doPour("naoh");
      if (k === "rinse") return doPour("water");
      if (k === "dump") return doDump();
      if (k === "shake") return doShake();
      if (k === "agno3") return doDrip("ag");
      if (k === "nh3") return doDrip("nh3", v);
      if (k === "cho") return doDrip("cho");
      if (k === "lamp") return doLamp(v);
      if (k === "bath") return doBath(true);
      if (k === "unbath") return doBath(false);
      if (k === "hcl") return doPour("hcl");
      if (k === "reset") return reset();
    }
  };

  AF.Hand.load(function (err) {
    if (err) { console.warn("hand:", err); return; }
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
    if (AF.Demo && AF.Demo.active) dt *= 0.8;
    worldClock += dt;
    if (AF.Assembly) {
      AF.Assembly.tick(dt);
      sim.assembled = AF.Assembly.isComplete();
    }
    stepSeq(dt);
    if (AF.Manual) AF.Manual.tick(dt);
    if (carryId) {
      var cp = AF.Assembly && AF.Assembly.get(carryId);
      if (!cp || !cp.path) { HAND.off(); carryId = null; }
    }
    sim.tick(dt);
    if (AF.Learn) AF.Learn.tick(sim, dt);
    vfx.update(dt, sim, AF.Assembly);

    // 铁夹：试管不在水浴里（或正在被拿着）时张开夹头
    var tubeHeld = AF.Manual && AF.Manual.isHolding("tube");
    var tubeMoving = seq.active === "bath" || seq.active === "unbath";
    var tubeFree = !sim.inBath || tubeHeld || tubeMoving ||
      (AF.Assembly && !AF.Assembly.isPlaced("tube"));
    var jaw = lab.stand.userData.jawF;
    if (jaw) {
      var jk = AF.damp(jaw.userData.k || 0, tubeFree ? 1 : 0, 9, dt);
      jaw.userData.k = jk;
      lab.stand.userData.jawF.rotation.y = -0.95 * jk;
      lab.stand.userData.jawB.rotation.y = 0.95 * jk;
    }

    // 火柴的火焰
    matchFlame.visible = matchLit;
    if (matchLit) {
      var mj = 1 + 0.08 * Math.sin(worldClock * 23.0) + 0.04 * Math.sin(worldClock * 41.0);
      matchFlame.scale.set(1, mj, 1);
    }

    if (AF.Sound) {
      var b = sim.bubBath;
      if (b > 0.12) {
        soundBubble -= dt;
        if (soundBubble <= 0) { AF.Sound.bubble(0.03 + 0.03 * b); soundBubble = 0.22 + Math.random() * 0.45; }
      }
    }
  }

  refreshHint();
  syncButtons();

  /* 调试/截图：?view=xxx&auto=1&t=8（秒）确定性快进 */
  function autoRun(limit) {
    var plan = [["wash", 0], ["shake", 5], ["dump", 8], ["rinse", 13], ["dump", 18],
                ["agno3", 23], ["nh3", 36, "end"], ["cho", 48], ["shake", 54],
                ["lamp", 58, true], ["bath", 62], ["unbath", 150], ["lamp", 155, false], ["hcl", 158]];
    var now = 0;
    for (var pi = 0; pi < plan.length; pi++) {
      if (plan[pi][1] > limit) break;
      while (now < plan[pi][1]) { stepWorld(1 / 60); now += 1 / 60; }
      AF.app.act(plan[pi][0], plan[pi][2]);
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

    /* 背景通道 → 供玻璃做屏幕空间折射 */
    if (AF.refr.amount.value > 0.001) {
      var k;
      for (k = 0; k < HIDE.length; k++) { hideWas[k] = HIDE[k].visible; HIDE[k].visible = false; }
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

      if (o.geometry && !o.geometry.attributes.normal) {
        bad.push("缺法线: " + (o.name || o.geometry.type));
      }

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
      // 试管插在试管架的孔里 / 悬在水浴烧杯里
      ["tube", "rack"], ["tube", "beaker"],
      // 胶头滴管插在自己的滴瓶里
      ["dropAg", "agno3"], ["dropNH3", "nh3"], ["dropCHO", "cho"],
      // 灯帽盖在灯上
      ["lamp", "lampCap"]
    ];
    var skipKeys = (opt.skip || ["root", "stand", "bench"]).concat(opt.extra || []);
    var parts = opt.parts || { stand: ["base", "rod"] };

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

  window.__af = {
    AF: AF, sim: sim, vfx: vfx, lab: lab, scene: scene, camera: camera,
    audit: AF.audit, auditLayout: AF.auditLayout,
    renderer: renderer, VIEWS: VIEWS,
    // goal / cam 用存取器：__af.goal = {...} 把值写进真正的相机对象，
    // 这样"钉死镜头"（goal 与 cam 设成同一组值）才真的生效
    get goal() { return goal; },
    set goal(v) { if (v) Object.keys(v).forEach(function (k) { if (k in goal) goal[k] = v[k]; }); },
    get cam() { return cam; },
    set cam(v) { if (v) Object.keys(v).forEach(function (k) { if (k in cam) cam[k] = v[k]; }); },
    pin: function (g) {
      Object.keys(g).forEach(function (k) { if (k in goal) { goal[k] = g[k]; cam[k] = g[k]; } });
      applyCamera();
      return 1;
    },
    setView: function (n) { if (VIEWS[n]) jumpTo(VIEWS[n]); },
    act: AF.app.act,
    reset: reset,
    advance: function (secs) {
      var n = Math.round(secs * 60);
      for (var i = 0; i < n; i++) stepWorld(1 / 60);
      UI.update(sim); refreshHint(); syncButtons();
      if (AF.Modes) AF.Modes.update();
    },
    tick: function (raw, n) {
      n = n || 1;
      for (var i = 0; i < n; i++) {
        var dt = raw * (AF.Speed ? AF.Speed.value : 1);
        var k = Math.max(1, Math.ceil(dt / 0.05));
        for (var j = 0; j < k; j++) stepWorld(dt / k);
        if (AF.Modes) AF.Modes.update();
      }
    },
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
        phase: sim.phase, T: +sim.T.toFixed(1), Ttube: +sim.Ttube.toFixed(1),
        clean: sim.clean, vTube: +(sim.vTube * 1000).toFixed(2),
        agAdded: sim.agAdded, nh3Added: sim.nh3Added, choAdded: sim.choAdded,
        precip: +(sim.precip * 1e6).toFixed(2), complex: +(sim.nComplex * 1e6).toFixed(2),
        mirror: +sim.mirror.toFixed(3), powder: +sim.powder.toFixed(3),
        mirrorQ: +sim.mirrorQ.toFixed(3), inBath: sim.inBath, lamp: sim.lampOn,
        reactDone: sim.reactDone, waste: sim.wasteTreated, done: sim.done
      };
    }
  };

  frame();
})();
