/* assembly.js — 器材拆装：零件平放在台面上，可拖拽，靠近目标位自动吸附 */
window.AF = window.AF || {};
(function (AF) {
  "use strict";

  var A = { parts: [], initial: "assembled", applied: "assembled", ready: false, jawK: 0 };

  // 台面上的摆放位。全部平放、轴线沿 x，压低高度，避免挡住后面的主线。
  // 两排错开：前排（z = 27）放烧杯和酒精灯，后排（z = 35）放试管和三支滴管；
  // 每件都是躺着的，按长度排开，互不重叠（包围盒审计会查这一条）。
  var SPOTS = {
    beaker:   { x: -30.0, z: 27 },
    lamp:     { x: -12.0, z: 27 },
    tube:     { x: -30.0, z: 35 },
    dropAg:   { x:  -6.0, z: 35 },
    dropNH3:  { x:  12.0, z: 35 },
    dropCHO:  { x:  30.0, z: 35 }
  };

  var ORDER = ["beaker", "lamp", "tube", "dropAg", "dropNH3", "dropCHO"];
  var NEED = {
    beaker: null, lamp: null, tube: null,
    dropAg: null, dropNH3: null, dropCHO: null
  };
  var LIFT = {
    beaker: 12, lamp: 5, tube: 12,
    dropAg: 14, dropNH3: 14, dropCHO: 14
  };

  /* 只算可见网格的包围盒：空几何体和隐藏的气体/液体不参与 */
  function bboxOf(o) {
    o.updateMatrixWorld(true);
    var bb = new THREE.Box3();
    o.traverse(function (m) {
      if (!m.isMesh || !m.visible) return;
      var g = m.geometry;
      if (!g || !g.attributes || !g.attributes.position) return;
      g.computeBoundingBox();
      bb.union(g.boundingBox.clone().applyMatrix4(m.matrixWorld));
    });
    return bb;
  }

  function centerOf(o) {
    var bb = bboxOf(o);
    return new THREE.Vector3((bb.min.x + bb.max.x) / 2, (bb.min.y + bb.max.y) / 2, (bb.min.z + bb.max.z) / 2);
  }

  // 平放到台面上：轴线放倒，按包围盒把视觉中心对到目标点，与模型原点无关
  function layOnBench(p) {
    var o = p.obj;
    o.rotation.set(0, 0, Math.PI / 2);
    o.position.set(0, 0, 0);
    var bb = bboxOf(o);
    var s = SPOTS[p.id];
    o.position.set(s.x - (bb.min.x + bb.max.x) / 2, -bb.min.y, s.z - (bb.min.z + bb.max.z) / 2);
    o.updateMatrixWorld(true);
  }

  // 三段路径：抬起 → 平移到目标正上方（或正前方）→ 落位
  function approach(p) {
    var cur = p.obj.position.clone(), s = p.pos;
    var lift = LIFT[p.id] || 14;
    if (p.id === "lamp") {
      // 酒精灯要从铁圈下面推进去，不能从上面落
      return [new THREE.Vector3(cur.x, lift, cur.z),
              new THREE.Vector3(s.x, lift, 16),
              new THREE.Vector3(s.x, s.y, s.z)];
    }
    return [new THREE.Vector3(cur.x, s.y + lift, cur.z),
            new THREE.Vector3(s.x, s.y + lift, s.z),
            s.clone()];
  }

  function place(p, instant) {
    p.placed = true;
    if (instant) {
      p.path = null;
      p.obj.rotation.copy(p.rot);
      p.obj.position.copy(p.pos);
    } else {
      p.path = approach(p);
    }
    p.obj.updateMatrixWorld(true);
  }

  function unplace(p) {
    p.placed = false;
    p.path = null;
    layOnBench(p);
  }

  function depSatisfied(p) {
    if (!p.need) return true;
    var d = A.get(p.need);
    return !d || d.placed;
  }

  function distToTarget(p) {
    var c = centerOf(p.obj);
    return Math.hypot(c.x - p.cTarget.x, c.z - p.cTarget.z);
  }

  /* ------------------------------------------------------------ 初始化 */
  A.init = function (lab) {
    A.lab = lab;
    A.hoses = [];

    A.parts = ORDER.map(function (id) {
      var obj = lab[id];
      return obj ? { id: id, obj: obj, need: NEED[id] } : null;
    }).filter(Boolean);

    A.parts.forEach(function (p) {
      p.pos = p.obj.position.clone();
      p.rot = p.obj.rotation.clone();
      p.placed = true;
      p.path = null;
      p.cTarget = centerOf(p.obj);
      p.obj.userData.asm = p.id;
      p.obj.userData.radius = p.obj.userData.radius || 4;
    });

    A.ready = true;
    A.setInitial(A.initial);
    return A;
  };

  A.get = function (id) {
    for (var i = 0; i < A.parts.length; i++) if (A.parts[i].id === id) return A.parts[i];
    return null;
  };

  A.isPlaced = function (id) {
    var p = A.get(id);
    return !!p && p.placed;
  };

  A.setInitial = function (mode) {
    A.applied = mode || "assembled";
    A.parts.forEach(function (p) {
      if (A.applied === "assembled") place(p, true);
      else unplace(p);
    });
  };

  A.isComplete = function () {
    for (var i = 0; i < A.parts.length; i++) if (!A.parts[i].placed) return false;
    return true;
  };

  A.nextNeeded = function () {
    for (var i = 0; i < ORDER.length; i++) {
      var p = A.get(ORDER[i]);
      if (p && !p.placed && depSatisfied(p)) return p;
    }
    return null;
  };

  A.syncHoses = function () {};

  /* ------------------------------------------------------------ 交互 */
  // 松手时判定吸附
  A.drop = function (id) {
    var p = A.get(id);
    if (!p) return "none";
    var d = distToTarget(p);
    if (p.placed) {
      if (d < 9.0) {
        p.obj.position.copy(p.pos);
        p.obj.rotation.copy(p.rot);
        p.path = null;
        return "kept";
      }
      unplace(p);
      return "removed";
    }
    if (!depSatisfied(p)) return "need:" + (p.need || "");
    if (d > 11.0) return "far";
    place(p, false);
    if (AF.Sound) AF.Sound.clink(0.10);
    return "ok";
  };

  A.placeAnimated = function (id) {
    var p = A.get(id);
    if (!p || p.placed) return false;
    if (!depSatisfied(p)) return false;
    place(p, false);
    if (AF.Sound) AF.Sound.clink(0.10);
    return true;
  };

  A.settle = function (id) {
    var p = A.get(id);
    if (!p) return;
    p.path = null;
    p.obj.rotation.copy(p.rot);
    p.obj.position.copy(p.pos);
    p.obj.updateMatrixWorld(true);
  };

  /* 存档：每一步开始时记下"哪些零件已经装好"，重置这一步时原样恢复 */
  A.snapshot = function () {
    var o = {};
    A.parts.forEach(function (p) { o[p.id] = !!p.placed; });
    return o;
  };

  A.restore = function (o) {
    A.parts.forEach(function (p) {
      var want = !!(o && o[p.id]);
      p.path = null;
      if (want) {
        p.placed = true;
        p.obj.position.copy(p.pos);
        p.obj.rotation.copy(p.rot);
      } else if (p.placed) {
        unplace(p);
      }
    });
  };

  /* ------------------------------------------------------------ 每帧 */
  A.tick = function (dt) {
    for (var i = 0; i < A.parts.length; i++) {
      var p = A.parts[i];
      if (!p.path) continue;
      var k = Math.min(1, dt * 9);
      p.obj.rotation.x += (p.rot.x - p.obj.rotation.x) * k;
      p.obj.rotation.y += (p.rot.y - p.obj.rotation.y) * k;
      p.obj.rotation.z += (p.rot.z - p.obj.rotation.z) * k;

      var tgt = p.path[0];
      var speed = 62 * dt;
      var d = p.obj.position.distanceTo(tgt);
      if (d <= speed) {
        p.obj.position.copy(tgt);
        p.path.shift();
        if (!p.path.length) {
          p.path = null;
          p.obj.rotation.copy(p.rot);
          if (AF.Sound) AF.Sound.stopper();
        }
      } else {
        p.obj.position.lerp(tgt, speed / d);
      }
    }
  };

  A.isBusy = function () {
    for (var i = 0; i < A.parts.length; i++) if (A.parts[i].path) return true;
    return false;
  };

  A.peek = function () {
    var n = A.nextNeeded();
    return n ? n.id : null;
  };

  AF.Assembly = A;
})(window.AF);
