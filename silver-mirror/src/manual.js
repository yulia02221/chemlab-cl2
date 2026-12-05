/* manual.js — 手动操作引擎：按住并拖动器材来完成实验动作
 *
 * 三种手势：
 *   carry    抓起一件器材在空中移动；靠近目标区（zone）时手伸过去，
 *            到位后由 zone 的回调决定发生什么（倒药、点火、验满…）
 *   progress 推拉 / 旋转：把一个 0..1 的进度推给 set(k)，松手时 commit(k)
 *
 * 物理约束（都在 tick 里做）：
 *   · 器皿不能沉进台面或阶梯台（落在台面上会有落台声）
 *   · 器皿不能穿过台面上的其它器材：矮的抬起来越过，高的挡住并发出碰撞声
 *   · 松手后没有就地留下的器材会被放回原处，放下时有一声
 */
window.AF = window.AF || {};
(function (AF) {
  "use strict";

  var V3 = THREE.Vector3;
  var M = { defs: {}, order: [], blockers: [], held: null };

  var ray = new THREE.Raycaster();
  var ndc = new THREE.Vector2();
  var _nz = new THREE.Vector3(0, 0, 1);
  var _pl = new THREE.Plane();
  var _hit = new THREE.Vector3();
  var _v = new THREE.Vector3();
  var _a = new THREE.Vector3();

  var env = { camera: null, toast: function () {}, sound: null };
  var lastSnd = -1;

  M.init = function (o) {
    for (var k in o) env[k] = o[k];
    return M;
  };

  /* ------------------------------------------------------------ 几何工具 */
  function setRay(cx, cy) {
    ndc.x = (cx / window.innerWidth) * 2 - 1;
    ndc.y = -(cy / window.innerHeight) * 2 + 1;
    ray.setFromCamera(ndc, env.camera);
    return ray.ray;
  }

  // 屏幕点 → 深度为 z 的竖直平面上的点
  function planePoint(cx, cy, z) {
    var r = setRay(cx, cy);
    _pl.set(_nz, -z);
    return r.intersectPlane(_pl, _hit) ? _hit : null;
  }

  // 视线到某个世界点的距离（用来判断"鼠标是不是指着这个目标"）
  function rayDist(cx, cy, p) {
    var r = setRay(cx, cy);
    _v.copy(p).sub(r.origin);
    var t = _v.dot(r.direction);
    if (t <= 0) return Infinity;
    _v.copy(r.origin).addScaledVector(r.direction, t);
    return _v.distanceTo(p);
  }

  M.screenOf = function (p) {
    _v.copy(p).project(env.camera);
    return {
      x: (_v.x * 0.5 + 0.5) * window.innerWidth,
      y: (-_v.y * 0.5 + 0.5) * window.innerHeight
    };
  };

  // 台面高度：后排阶梯台比前排高
  M.floorAt = function (x, z) { return z < -9.5 ? 12 : 0; };

  /* ------------------------------------------------------------ 登记 */
  M.add = function (def) {
    def.state = {};
    M.defs[def.id] = def;
    M.order.push(def);
    return def;
  };

  M.addBlocker = function (b) {
    M.blockers.push(b);
    return b;
  };

  M.get = function (id) { return M.defs[id] || null; };

  // 这件器材现在归手动引擎管（正被拿着，或者已经就地留下）
  M.owns = function (id) {
    var d = M.defs[id];
    if (!d) return false;
    return (M.held && M.held.d === d) || !!d.state.latched || !!d.ret;
  };
  M.isHolding = function (id) { return !!(M.held && M.held.d.id === id); };

  function snd(mat, vol) {
    if (!env.sound) return;
    var now = performance.now();
    if (now - lastSnd < 70) return;
    lastSnd = now;
    env.sound.contact(mat, vol);
  }

  /* ------------------------------------------------------------ 拿起 */
  M.grab = function (id, x, y) {
    var d = M.defs[id];
    if (!d || M.held) return false;
    if (d.enabled && !d.enabled()) return false;
    if (d.onGrab && d.onGrab() === false) return false;
    if (M.onGrabStart) M.onGrabStart();

    var h = {
      d: d, x: x, y: y, x0: x, y0: y, t: 0, k: 0, k0: 0,
      zone: null, zoneT: 0, reach: 0, speed: 0,
      free: new V3(), off: new V3(), z: 0, px: x, py: y, bench: 0
    };
    M.held = h;
    d.ret = null;

    if (d.kind === "carry") {
      var st = d.state;
      if (st.latched) {
        st.latched = null;
        if (st.zone && st.zone.leave) st.zone.leave(st.zone);
        st.zone = null;
      }
      // carryZ：拿起来以后在哪个深度平面上移动。灯帽在灯上时 z=0，
      // 但它只能放在台面上（z=3.4），所以搬运平面取它落台的位置。
      h.z = d.carryZ !== undefined ? d.carryZ : d.obj.position.z;
      var p = planePoint(x, y, h.z);
      if (p) h.off.set(p.x - d.obj.position.x, p.y - d.obj.position.y, 0);
      h.free.copy(d.obj.position);
      h.reach = 0;
    } else {
      h.k0 = h.k = d.get();
      d.set(h.k);
    }
    if (env.sound) snd(d.mat || "glass", 0.25);
    return true;
  };

  /* ------------------------------------------------------------ 移动 */
  M.move = function (x, y) {
    var h = M.held;
    if (!h) return;
    h.speed = Math.min(1, Math.hypot(x - h.px, y - h.py) / 26);
    h.px = x; h.py = y;
    h.x = x; h.y = y;

    var d = h.d;
    if (d.kind === "carry") {
      var p = planePoint(x, y, h.z);
      if (p) h.free.set(p.x - h.off.x, p.y - h.off.y, h.z);

      var best = null, bd = Infinity;
      (d.zones || []).forEach(function (z) {
        if (z.enabled && !z.enabled()) return;
        var dd = rayDist(x, y, z.at);
        if (dd < z.r && dd < bd) { bd = dd; best = z; }
      });
      if (best !== h.zone) {
        if (h.zone && h.zone.leave) h.zone.leave(h.zone);
        h.zone = best;
        h.zoneT = 0;
        if (best) {
          if (best.enter && best.enter(best) === false) {
            h.zone = null;                        // 目标不接受：手伸过去也没用
          } else {
            snd(d.mat || "glass", 0.45);          // 碰到目标：一声
          }
        }
      }
    } else {
      var px = d.pxRange || 90;
      var dk = 0;
      if (d.axis === "right") dk = (x - h.x0) / px;
      else if (d.axis === "left") dk = (h.x0 - x) / px;
      else if (d.axis === "down") dk = (y - h.y0) / px;
      else if (d.axis === "up") dk = (h.y0 - y) / px;
      else dk = ((x - h.x0) + (y - h.y0)) / px;   // away：往任意方向拖开
      var k = AF.clamp(h.k0 + dk, 0, 1);
      if (Math.abs(k - h.k) > 0.004) {
        if (d.snapAt !== undefined && (h.k - d.snapAt) * (k - d.snapAt) < 0) snd(d.mat || "metal", 0.7);
        h.k = k;
        d.set(k);
      }
    }
  };

  /* ------------------------------------------------------------ 松手 */
  M.release = function () {
    var h = M.held;
    if (!h) return;
    var d = h.d;
    M.held = null;

    if (d.kind === "carry") {
      var keep = false;
      if (h.zone) {
        if (h.zone.release) keep = h.zone.release(h.zone) === true;
        if (!keep && h.zone.leave) h.zone.leave(h.zone);
      } else if (d.onDropOut) {
        d.onDropOut();
      }
      if (keep) {
        d.state.latched = true;
        d.state.zone = h.zone;
        if (h.zone.pose) applyPose(d.obj, h.zone.pose);
      } else {
        startReturn(d);
      }
    } else {
      d.commit(h.k);
    }
    if (d.onRelease) d.onRelease();
  };

  function applyPose(o, pose) {
    if (pose.pos) o.position.copy(pose.pos);
    if (pose.rot) o.rotation.set(pose.rot.x, pose.rot.y, pose.rot.z);
  }

  function startReturn(d) {
    d.ret = { t: 0, dur: 0.42, p0: d.obj.position.clone(), r0: d.obj.rotation.clone() };
  }

  /* ------------------------------------------------------------ 每帧 */
  M.tick = function (dt) {
    var h = M.held;
    if (h) {
      h.t += dt;
      h.speed *= Math.exp(-8 * dt);
      var d = h.d;
      if (d.kind === "carry") stepCarry(h, d, dt);
    }

    for (var i = 0; i < M.order.length; i++) {
      var it = M.order[i];
      if (!it.ret) continue;
      var r = it.ret, rest = it.rest();
      r.t += dt;
      var k = AF.clamp(r.t / r.dur, 0, 1), e = k * k * (3 - 2 * k);
      it.obj.position.lerpVectors(r.p0, rest.pos, e);
      it.obj.position.y += Math.sin(Math.PI * e) * 2.4;
      it.obj.rotation.set(
        AF.lerp(r.r0.x, rest.rot.x, e),
        AF.lerp(r.r0.y, rest.rot.y, e),
        AF.lerp(r.r0.z, rest.rot.z, e));
      if (k >= 1) {
        it.obj.position.copy(rest.pos);
        it.obj.rotation.set(rest.rot.x, rest.rot.y, rest.rot.z);
        it.ret = null;
        snd(it.mat || "glass", 0.5);               // 放回台面：一声
      }
    }
  };

  function stepCarry(h, d, dt) {
    var o = d.obj;
    var want = h.zone ? 1 : 0;
    h.reach = AF.damp(h.reach, want, 13, dt);

    _a.copy(h.free);
    var rot = null;
    if (h.zone && h.zone.pose) {
      _a.lerp(h.zone.pose.pos, h.reach);
      rot = h.zone.pose.rot;
    }

    // 台面 / 阶梯台
    var floor = M.floorAt(_a.x, _a.z) + (d.minY || 0);
    if (_a.y < floor) {
      _a.y = floor;
      if (h.bench <= 0 && h.speed > 0.08) snd(d.mat || "glass", 0.3 + 0.5 * h.speed);
      h.bench = 0.35;
    } else if (h.bench > 0) h.bench -= dt;

    // 其它器材：矮的抬起来越过，高的挡住。
    // 手已经伸进目标区时不判：目标姿态是算好的，再被挡一下反而会够不着。
    var r = d.r || 2;
    for (var i = 0; i < M.blockers.length && h.reach < 0.5; i++) {
      var b = M.blockers[i];
      if (b.off) continue;
      var dx = _a.x - b.x, dz = _a.z - b.z;
      var dist = Math.hypot(dx, dz), lim = r + b.r;
      if (dist >= lim) { b._t = 0; continue; }
      if (_a.y >= b.top - 0.15) continue;           // 已经高过它
      if (b.top <= (d.maxLift || 26)) {
        _a.y = b.top + 0.05;                        // 抬到它上面
        if (!(b._t > 0) && h.speed > 0.05) snd(b.mat || d.mat || "glass", 0.35 + 0.5 * h.speed);
      } else {
        if (dist < 1e-4) { dx = 1; dz = 0; dist = 1; }
        _a.x = b.x + dx / dist * lim;               // 太高：推出来
        _a.z = b.z + dz / dist * lim;
        if (!(b._t > 0) && h.speed > 0.05) snd(b.mat || d.mat || "glass", 0.35 + 0.5 * h.speed);
      }
      b._t = 0.3;
    }
    for (var j = 0; j < M.blockers.length; j++) {
      if (M.blockers[j]._t > 0) M.blockers[j]._t -= dt;
    }

    _a.x = AF.clamp(_a.x, -80, 80);
    _a.y = AF.clamp(_a.y, 0, 74);

    var kk = 1 - Math.exp(-20 * dt);
    o.position.lerp(_a, kk);
    if (rot) {
      o.rotation.x += (rot.x - o.rotation.x) * kk;
      o.rotation.y += (rot.y - o.rotation.y) * kk;
      o.rotation.z += (rot.z - o.rotation.z) * kk;
    } else if (d.rest) {
      var rr = d.rest().rot;
      o.rotation.x += (rr.x - o.rotation.x) * kk;
      o.rotation.y += (rr.y - o.rotation.y) * kk;
      o.rotation.z += (rr.z - o.rotation.z) * kk;
    }

    if (h.zone) {
      h.zoneT += dt;
      if (h.zone.hold) h.zone.hold(h.zone, dt, h.zoneT);
    }
  }

  /* ------------------------------------------------------------ 复位 / 存档 */
  M.reset = function () {
    if (M.held) {
      var h = M.held;
      if (h.zone && h.zone.leave) h.zone.leave(h.zone);
      M.held = null;
    }
    M.order.forEach(function (d) {
      d.ret = null;
      d.state.latched = false;
      d.state.zone = null;
      if (d.kind === "carry") {
        var r = d.rest();
        d.obj.position.copy(r.pos);
        d.obj.rotation.set(r.rot.x, r.rot.y, r.rot.z);
      }
    });
  };

  M.snapshot = function () {
    var o = {};
    M.order.forEach(function (d) { if (d.state.latched) o[d.id] = 1; });
    return o;
  };

  M.restore = function (o) {
    M.reset();
    M.order.forEach(function (d) {
      if (o && o[d.id] && d.relatch) d.relatch();
    });
  };

  /* 无头验证用的假手势 */
  M.test = {
    down: function (id, x, y) { return M.grab(id, x, y); },
    move: function (x, y) { M.move(x, y); },
    up: function () { M.release(); }
  };

  AF.Manual = M;
})(window.AF);
