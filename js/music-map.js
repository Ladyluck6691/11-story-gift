window.MUSIC_MAP = {};
window.MUSIC_FALLBACK = "05-demo";
(function () {
  var MU = { el: null, cur: "", node: "", blocked: false, off: false, fading: false };
  var ALL = [];

  function kill(el) {
    if (!el) return;
    try { el.pause(); } catch (e) {}
    try { el.currentTime = 0; } catch (e) {}
    var i = ALL.indexOf(el);
    if (i >= 0) ALL.splice(i, 1);
  }

  function killAll() {
    for (var i = 0; i < ALL.length; i++) {
      try { ALL[i].pause(); } catch (e) {}
      try { ALL[i].currentTime = 0; } catch (e) {}
    }
    ALL = [];
  }

  function muPlay(name) {
    if (MU.cur === name && MU.el) return;
    kill(MU.el);
    MU.el = null; MU.cur = "";
    if (!name) return;
    try {
      var a = new Audio("assets/music/" + name + ".mp3?m=1");
      a.loop = true; a.volume = 0.7; a.preload = "auto";
      MU.el = a; MU.cur = name;
      ALL.push(a);
      var p = a.play();
      if (p && p.catch) p.catch(function () {
        kill(a);
        if (MU.el === a) { MU.el = null; MU.cur = ""; }
        MU.blocked = true;
      });
    } catch (e) {}
  }

  window.muStart = function () {
    killAll();
    MU.el = null; MU.cur = ""; MU.node = "";
    MU.off = false; MU.blocked = false; MU.fading = false;
  };

  window.muSync = function (nodeId) {
    if (nodeId) MU.node = nodeId;
    if (MU.off || MU.blocked) return;
    var name = (window.MUSIC_MAP || {})[MU.node] || window.MUSIC_FALLBACK || "";
    if (name && MU.cur !== name) muPlay(name);
  };

  window.muPause = function (on) {
    if (!MU.el) return;
    try {
      if (on) MU.el.pause();
      else { var p2 = MU.el.play(); if (p2 && p2.catch) p2.catch(function () {}); }
    } catch (e) {}
  };

  window.muFadeStop = function (ms) {
    var el = MU.el;
    if (!el) { MU.off = true; return; }
    var dur = ms || 700, start = 0.7, t0 = 0;
    try { start = el.volume; } catch (e) {}
    MU.fading = true; MU.off = true;
    function step(ts) {
      if (!t0) t0 = ts;
      var k = Math.min(1, (ts - t0) / dur);
      try { el.volume = Math.max(0, start * (1 - k)); } catch (e) {}
      if (k < 1) { requestAnimationFrame(step); return; }
      kill(el);
      MU.fading = false;
      if (MU.el === el) { MU.el = null; MU.cur = ""; MU.node = ""; }
    }
    requestAnimationFrame(step);
  };

  window.muStop = function () {
    killAll();
    MU.el = null; MU.cur = ""; MU.node = "";
    MU.blocked = false; MU.off = true; MU.fading = false;
  };

  document.addEventListener("pointerdown", function () {
    if (MU.blocked) { MU.blocked = false; window.muSync(MU.node); }
  });
})();
