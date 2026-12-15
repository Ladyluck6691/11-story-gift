/* v6: alive but clean.
   - zoom runs on the element itself (WAAPI), so the class churn in app.js
     can no longer restart it -> no flash
   - glare sweep stays off (it was the bright band)
   - dust sparkle kept, static, no restart
   - soft crossfade: old frame on a separate layer fades out over the new one.
     Both frames are decoded by then, so no blank frame is possible.
   - previous frame is still held until the next one is decoded */
(function () {
  'use strict';

  var XFADE = 220;
  if (window.SG_NO_XFADE) XFADE = 0;

  var st = document.createElement('style');
  st.textContent =
    '.stage__art.has-photo{animation:none!important}' +
    '.stage__art.has-photo::before{display:none!important;animation:none!important}' +
    '.stage__art.has-photo::after{display:block!important;animation:none!important;' +
      'opacity:.3!important;transform:none!important}' +
    '.sg-xf{position:absolute;inset:0;pointer-events:none;z-index:2;' +
      'background-size:cover;background-position:center;background-repeat:no-repeat;' +
      'will-change:opacity}';
  (document.head || document.documentElement).appendChild(st);

  /* ---- preload, holding references so the decoder keeps them ---- */
  var ready = Object.create(null);
  var hold = [];

  function load(url) {
    if (!url || url in ready) return;
    ready[url] = 0;
    var im = new Image();
    hold.push(im);
    im.onload = function () {
      var done = function () { ready[url] = 1; };
      if (im.decode) im.decode().then(done, done); else done();
    };
    im.onerror = function () { ready[url] = 1; };
    im.src = url;
  }

  var seen = {}, list = [];
  function walk(o, d) {
    if (!o || typeof o !== 'object' || d > 6) return;
    for (var k in o) {
      if (!Object.prototype.hasOwnProperty.call(o, k)) continue;
      var v = o[k];
      if (k === 'img' && typeof v === 'string') {
        if (!seen[v]) { seen[v] = 1; list.push(v); }
      } else if (v && typeof v === 'object') walk(v, d + 1);
    }
  }
  try { walk(window.DEMO, 0); walk(window.QUEST, 0); } catch (e) {}

  var idx = 0;
  function pump() {
    if (idx >= list.length) return;
    for (var b = 0; b < 4 && idx < list.length; b++) load('assets/scenes/' + list[idx++] + '.webp');
    setTimeout(pump, 120);
  }
  pump();

  /* ---- zoom: driven on the element, immune to class churn ---- */
  function zoomOn(art) {
    if (!art.animate || art.__sgZoom) return;
    art.__sgZoom = 1;
    try {
      art.animate([
        { transform: 'scale(1.03) translate3d(0, 1%, 0)' },
        { transform: 'scale(1.06) translate3d(-0.22%, -0.15%, 0)', offset: 0.5 },
        { transform: 'scale(1.10) translate3d(0, -1.6%, 0)' }
      ], { duration: 15000, iterations: Infinity, direction: 'alternate', easing: 'linear' });
    } catch (e) { art.__sgZoom = 0; }
  }

  function urlOf(s) {
    if (!s) return '';
    var m = /url\(["']?([^"')]+)["']?\)/.exec(s);
    return m ? m[1] : '';
  }

  function crossfade(art, oldUrl) {
    if (XFADE <= 0 || !oldUrl || !art.animate || !art.parentNode) return;
    var g;
    try {
      g = document.createElement('div');
      g.className = 'sg-xf';
      g.style.backgroundImage = 'url("' + oldUrl + '")';
      var cs = getComputedStyle(art);
      if (cs.transform && cs.transform !== 'none') {
        g.style.transform = cs.transform;
        g.style.transformOrigin = cs.transformOrigin;
      }
      art.parentNode.appendChild(g);
      var a = g.animate(
        [{ opacity: 1 }, { opacity: 0 }],
        { duration: XFADE, easing: 'ease-out', fill: 'forwards' }
      );
      var kill = function () { if (g && g.parentNode) g.parentNode.removeChild(g); };
      a.onfinish = kill;
      a.oncancel = kill;
      setTimeout(kill, XFADE + 400);
    } catch (e) {
      if (g && g.parentNode) g.parentNode.removeChild(g);
    }
  }

  var attached = new WeakSet();

  function attach(art) {
    if (attached.has(art)) return;
    attached.add(art);

    var shown = urlOf(art.style.backgroundImage);
    var wanted = shown;
    var busy = false;

    function setBg(u) {
      busy = true;
      art.style.backgroundImage = u ? 'url("' + u + '")' : '';
      busy = false;
    }

    function commit(u) {
      var old = shown;
      setBg(u);
      shown = u;
      zoomOn(art);
      if (old && old !== u) crossfade(art, old);
    }

    new MutationObserver(function () {
      if (busy) return;
      var u = urlOf(art.style.backgroundImage);
      if (!u) { shown = ''; wanted = ''; return; }
      if (u === shown && u === wanted) return;
      wanted = u;

      if (ready[u] === 1) { commit(u); return; }

      load(u);
      if (shown && urlOf(art.style.backgroundImage) !== shown) setBg(shown);

      var tries = 0;
      var tick = setInterval(function () {
        tries++;
        if (ready[u] === 1 || tries > 400) {
          clearInterval(tick);
          if (wanted === u && u !== shown) commit(u);
        }
      }, 20);
    }).observe(art, { attributes: true, attributeFilter: ['style'] });
  }

  function scan() {
    var n = document.querySelectorAll('.stage__art');
    for (var i = 0; i < n.length; i++) attach(n[i]);
  }

  scan();
  new MutationObserver(scan).observe(document.documentElement, { childList: true, subtree: true });
})();
