/* labtest.js — 只渲染器材层的最小场景，用来在重写其余模块之前验收模型 */
(function () {
  "use strict";
  var AF = window.AF;
  var canvas = document.getElementById("view");

  var renderer = new THREE.WebGLRenderer({
    canvas: canvas, antialias: true, alpha: true, powerPreference: "high-performance"
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.94;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearAlpha(0);
  AF.aniso = renderer.capabilities.getMaxAnisotropy();

  var scene = new THREE.Scene();
  scene.environment = AF.buildEnv(renderer);
  var camera = new THREE.PerspectiveCamera(34, 1, 0.6, 3000);
  var M = AF.buildMaterials();
  var lab = AF.buildLab(scene, M);

  var bgSize = new THREE.Vector2();
  var bgTarget = new THREE.WebGLRenderTarget(720, 450, {
    minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat, depthBuffer: true, stencilBuffer: false
  });
  bgTarget.texture.encoding = THREE.sRGBEncoding;
  AF.refr.tex.value = bgTarget.texture;
  AF.refr.amount.value = 0.38;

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

  var REFR = [];
  scene.traverse(function (o) {
    if (o.isMesh && AF.refr.users && AF.refr.users.indexOf(o.material) >= 0) REFR.push(o);
  });

  var cam = { tx: -4, ty: 20, tz: 0, dist: 152, az: 0, pol: 1.32 };
  function applyCamera() {
    var sp = Math.sin(cam.pol), cp = Math.cos(cam.pol);
    camera.position.set(
      cam.tx + cam.dist * sp * Math.sin(cam.az),
      cam.ty + cam.dist * cp,
      cam.tz + cam.dist * sp * Math.cos(cam.az));
    camera.lookAt(cam.tx, cam.ty, cam.tz);
  }

  function resize() {
    var w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    AF.Post.resize(w, h);
    renderer.getDrawingBufferSize(bgSize);
    bgTarget.setSize(Math.max(64, Math.floor(bgSize.x * 0.5)), Math.max(64, Math.floor(bgSize.y * 0.5)));
    AF.refr.res.value.set(bgSize.x, bgSize.y);
  }
  AF.Post.init(renderer, window.innerWidth, window.innerHeight);
  resize();
  window.addEventListener("resize", resize);

  function frame() {
    applyCamera();
    if (AF.refr.amount.value > 0.001) {
      var hide = lab.refractHide, k;
      for (k = 0; k < hide.length; k++) hide[k].visible = false;
      for (k = 0; k < REFR.length; k++) REFR[k].visible = false;
      renderer.setRenderTarget(bgTarget);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      for (k = 0; k < hide.length; k++) hide[k].visible = true;
      for (k = 0; k < REFR.length; k++) REFR[k].visible = true;
    }
    AF.Post.render(scene, camera);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  window.__af = {
    AF: AF, scene: scene, camera: camera, renderer: renderer, lab: lab, M: M, cam: cam,
    setCam: function (o) { for (var k in o) cam[k] = o[k]; },
    info: function () {
      var i = renderer.info;
      return { calls: i.render.calls, tris: i.render.triangles, tex: i.memory.textures, geo: i.memory.geometries };
    },
    bbox: function (name) {
      var o = lab[name];
      if (!o) return null;
      o.updateWorldMatrix(true, true);
      var b = new THREE.Box3().setFromObject(o);
      return [b.min.x, b.min.y, b.min.z, b.max.x, b.max.y, b.max.z].map(function (v) { return +v.toFixed(2); });
    }
  };
})();
