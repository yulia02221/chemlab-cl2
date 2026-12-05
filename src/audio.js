/* audio.js — 程序化音效（WebAudio，无外部素材） */
window.AF = window.AF || {};
(function (AF) {
  "use strict";

  var ctx = null, master = null, noiseBuf = null;
  var pourNode = null, pourGain = null, riseNode = null, riseGain = null;
  var S = { on: true, ready: false };

  function makeNoise(seconds) {
    var len = Math.floor(ctx.sampleRate * seconds);
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  function env(node, gain, t0, attack, decay, peak) {
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(peak, t0 + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + decay);
  }

  S.init = function () {
    if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.55;
    master.connect(ctx.destination);
    noiseBuf = makeNoise(2.0);
    S.ready = true;
  };

  S.setEnabled = function (on) {
    S.on = on;
    if (master) master.gain.value = on ? 0.55 : 0;
  };
  S.isEnabled = function () { return S.on; };

  function now() { return ctx.currentTime; }

  function noiseSrc() {
    var s = ctx.createBufferSource();
    s.buffer = noiseBuf;
    s.loop = true;
    return s;
  }

  // 玻璃相碰：短促、清亮
  S.clink = function (vol) {
    if (!S.ready || !S.on) return;
    var t = now();
    var g = ctx.createGain();
    g.connect(master);
    var s = noiseSrc();
    var bp = ctx.createBiquadFilter();
    bp.type = "bandpass"; bp.frequency.value = 2600 + Math.random() * 900; bp.Q.value = 7;
    s.connect(bp); bp.connect(g);
    env(s, g, t, 0.002, 0.075, (vol || 0.22));
    s.start(t); s.stop(t + 0.12);

    var o = ctx.createOscillator();
    var og = ctx.createGain();
    o.type = "sine"; o.frequency.value = 1750 + Math.random() * 500;
    o.connect(og); og.connect(master);
    env(o, og, t, 0.002, 0.10, (vol || 0.10));
    o.start(t); o.stop(t + 0.14);
  };

  // 橡胶塞：闷、短
  S.stopper = function (vol) {
    if (!S.ready || !S.on) return;
    var t = now(), v = vol === undefined ? 1 : vol;
    var g = ctx.createGain();
    g.connect(master);
    var s = noiseSrc();
    var lp = ctx.createBiquadFilter();
    lp.type = "lowpass"; lp.frequency.value = 700; lp.Q.value = 1.2;
    s.connect(lp); lp.connect(g);
    env(s, g, t, 0.004, 0.11, 0.30 * v);
    s.start(t); s.stop(t + 0.16);

    var o = ctx.createOscillator(), og = ctx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(120, t);
    o.frequency.exponentialRampToValueAtTime(62, t + 0.13);
    o.connect(og); og.connect(master);
    env(o, og, t, 0.004, 0.13, 0.16 * v);
    o.start(t); o.stop(t + 0.2);
  };

  // 金属夹：脆
  S.click = function (vol) {
    if (!S.ready || !S.on) return;
    var t = now(), v = vol === undefined ? 1 : vol;
    var g = ctx.createGain();
    g.connect(master);
    var s = noiseSrc();
    var bp = ctx.createBiquadFilter();
    bp.type = "bandpass"; bp.frequency.value = 3400; bp.Q.value = 3;
    s.connect(bp); bp.connect(g);
    env(s, g, t, 0.001, 0.045, 0.34 * v);
    s.start(t); s.stop(t + 0.08);
  };

  // 木头 / 纸 / 火柴盒：干而短的一下
  S.tap = function (vol) {
    if (!S.ready || !S.on) return;
    var t = now(), v = vol === undefined ? 0.16 : vol;
    var g = ctx.createGain();
    g.connect(master);
    var s = noiseSrc();
    var bp = ctx.createBiquadFilter();
    bp.type = "bandpass"; bp.frequency.value = 820 + Math.random() * 240; bp.Q.value = 1.4;
    s.connect(bp); bp.connect(g);
    env(s, g, t, 0.001, 0.055, v);
    s.start(t); s.stop(t + 0.1);

    var o = ctx.createOscillator(), og = ctx.createGain();
    o.type = "triangle";
    o.frequency.setValueAtTime(210, t);
    o.frequency.exponentialRampToValueAtTime(120, t + 0.06);
    o.connect(og); og.connect(master);
    env(o, og, t, 0.001, 0.06, v * 0.5);
    o.start(t); o.stop(t + 0.09);
  };

  // 器皿落到台面：闷响 + 一点点玻璃的余音
  S.thud = function (vol) {
    if (!S.ready || !S.on) return;
    var t = now(), v = vol === undefined ? 0.2 : vol;
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(58, t + 0.12);
    o.connect(g); g.connect(master);
    env(o, g, t, 0.002, 0.13, v);
    o.start(t); o.stop(t + 0.18);

    var s = noiseSrc(), ng = ctx.createGain();
    var lp = ctx.createBiquadFilter();
    lp.type = "lowpass"; lp.frequency.value = 480;
    s.connect(lp); lp.connect(ng); ng.connect(master);
    env(s, ng, t, 0.002, 0.07, v * 0.7);
    s.start(t); s.stop(t + 0.11);
  };

  /* 器材相碰：按材质选音色，vol 由撞击速度决定（0..1） */
  S.contact = function (mat, vol) {
    if (!S.ready || !S.on) return;
    var v = Math.max(0.04, Math.min(1, vol === undefined ? 0.5 : vol));
    if (mat === "glass") S.clink(0.06 + 0.20 * v);
    else if (mat === "rubber") S.stopper(0.35 + 0.65 * v);
    else if (mat === "metal" || mat === "iron") S.click(0.3 + 0.7 * v);
    else if (mat === "wood") S.tap(0.06 + 0.16 * v);
    else if (mat === "paper") S.tap(0.03 + 0.06 * v);
    else S.thud(0.08 + 0.16 * v);
  };

  // 胶头：橡胶挤压
  S.squeeze = function () {
    if (!S.ready || !S.on) return;
    var t = now();
    var g = ctx.createGain();
    g.connect(master);
    var s = noiseSrc();
    var lp = ctx.createBiquadFilter();
    lp.type = "lowpass"; lp.frequency.value = 900; lp.Q.value = 2.4;
    s.connect(lp); lp.connect(g);
    env(s, g, t, 0.01, 0.16, 0.22);
    s.start(t); s.stop(t + 0.22);
  };

  // 气泡 / 冒泡
  S.bubble = function (vol) {
    if (!S.ready || !S.on) return;
    var t = now();
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = "sine";
    var f = 260 + Math.random() * 320;
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(f * 2.2, t + 0.09);
    o.connect(g); g.connect(master);
    env(o, g, t, 0.004, 0.09, (vol || 0.07));
    o.start(t); o.stop(t + 0.14);
  };

  // 连续水声：倒入 / 喷泉
  S.startPour = function (level) {
    if (!S.ready || !S.on || pourNode) return;
    var s = noiseSrc();
    var bp = ctx.createBiquadFilter();
    bp.type = "bandpass"; bp.frequency.value = 1100; bp.Q.value = 0.9;
    var lp = ctx.createBiquadFilter();
    lp.type = "lowpass"; lp.frequency.value = 4200;
    var g = ctx.createGain();
    g.gain.value = 0.0001;
    s.connect(bp); bp.connect(lp); lp.connect(g); g.connect(master);
    s.start();
    g.gain.exponentialRampToValueAtTime(level || 0.10, now() + 0.25);
    pourNode = s; pourGain = g;
  };

  S.setPourLevel = function (v) {
    if (!pourGain) return;
    pourGain.gain.setTargetAtTime(Math.max(0.0001, v), now(), 0.15);
  };

  S.stopPour = function () {
    if (!pourNode) return;
    var g = pourGain, s = pourNode;
    g.gain.cancelScheduledValues(now());
    g.gain.setTargetAtTime(0.0001, now(), 0.12);
    setTimeout(function () { try { s.stop(); } catch (e) {} }, 400);
    pourNode = null; pourGain = null;
  };

  // 低频水涌（液面上升）
  S.startRise = function () {
    if (!S.ready || !S.on || riseNode) return;
    var s = noiseSrc();
    var lp = ctx.createBiquadFilter();
    lp.type = "lowpass"; lp.frequency.value = 340; lp.Q.value = 1.6;
    var g = ctx.createGain();
    g.gain.value = 0.0001;
    s.connect(lp); lp.connect(g); g.connect(master);
    s.start();
    g.gain.exponentialRampToValueAtTime(0.055, now() + 0.4);
    riseNode = s; riseGain = g;
  };

  S.stopRise = function () {
    if (!riseNode) return;
    var g = riseGain, s = riseNode;
    g.gain.setTargetAtTime(0.0001, now(), 0.2);
    setTimeout(function () { try { s.stop(); } catch (e) {} }, 500);
    riseNode = null; riseGain = null;
  };

  /* ---------------------------------------------------------- 旁白（语音合成） */
  var speech = window.speechSynthesis || null;
  var voice = null;

  function pickVoice() {
    if (!speech) return null;
    var vs = speech.getVoices() || [];
    var zh = vs.filter(function (v) { return /zh|cmn|Chinese/i.test(v.lang + " " + v.name); });
    if (!zh.length) return null;
    var prefer = ["Xiaoxiao", "Huihui", "Yaoyao", "Kangkang", "Ting-Ting", "Mei-Jia", "female"];
    for (var i = 0; i < prefer.length; i++) {
      for (var j = 0; j < zh.length; j++) {
        if (zh[j].name.indexOf(prefer[i]) >= 0) return zh[j];
      }
    }
    return zh[0];
  }

  if (speech) {
    voice = pickVoice();
    speech.onvoiceschanged = function () { voice = pickVoice(); };
  }

  S.hasVoice = function () { return !!speech; };
  S.canSpeak = function () { return !!speech && !!pickVoice(); };

  // 按标点拆成短句：一次合成一整段会拖成平调，拆开才有换气感
  function clauses(text) {
    var out = [], cur = "";
    for (var i = 0; i < text.length; i++) {
      var c = text.charAt(i);
      cur += c;
      if (c === "。" || c === "！" || c === "？" || c === "；") {
        out.push(cur); cur = "";
      } else if (c === "，" && cur.length >= 26) {
        out.push(cur); cur = "";
      }
    }
    if (cur.trim()) out.push(cur);
    return out;
  }

  var sayToken = 0, sayTimer = null, sayGuard = null;

  S.say = function (text, onDone) {
    if (!speech || !S.on || !text) { if (onDone) onDone(); return; }
    try { speech.cancel(); } catch (e) {}
    var token = ++sayToken;
    var list = clauses(String(text));
    var i = 0;
    var finished = false;

    function done() {
      if (finished) return;
      finished = true;
      if (onDone) onDone();
    }

    function next() {
      if (token !== sayToken) return;
      if (i >= list.length) { done(); return; }
      var seg = list[i].replace(/^[，、；]/, "").trim();
      if (!seg) { i++; next(); return; }
      var u = new SpeechSynthesisUtterance(seg);
      u.lang = "zh-CN";
      u.rate = 0.97 + (i % 3) * 0.02;
      u.pitch = 0.98 + (i % 2) * 0.03;
      u.volume = 1.0;
      if (!voice) voice = pickVoice();
      if (voice) u.voice = voice;
      var advanced = false;
      function advance(delay) {
        if (advanced || token !== sayToken) return;
        advanced = true;
        if (sayGuard) { clearTimeout(sayGuard); sayGuard = null; }
        i++;
        sayTimer = setTimeout(next, delay);
      }
      u.onend = function () { advance(150); };
      u.onerror = function () { advance(60); };
      // 兜底：没有声卡的环境、或某些浏览器丢掉 onend 时，
      // 没有它演示会卡在每一镜的硬上限上。
      sayGuard = setTimeout(function () { advance(60); }, 2600 + seg.length * 240);
      try { speech.speak(u); } catch (e) { done(); }
    }

    next();
  };

  S.pauseSay = function () { if (speech && speech.speaking) { try { speech.pause(); } catch (e) {} } };
  S.resumeSay = function () { if (speech && speech.paused) { try { speech.resume(); } catch (e) {} } };

  S.stopSay = function () {
    if (!speech) return;
    sayToken++;
    if (sayTimer) { clearTimeout(sayTimer); sayTimer = null; }
    if (sayGuard) { clearTimeout(sayGuard); sayGuard = null; }
    try { speech.cancel(); } catch (e) {}
  };

  AF.Sound = S;
})(window.AF);
