/* v8: all effects back, no flash.
   - NAPLYV: new frame fades in on top of the previous one (450 ms).
     The old frame sits underneath the whole time, so there is never a blank
     frame and never a bright duplicate: blur (sgWarm) stays removed.
   - ZOOM: slow ken-burns, driven through WAAPI on the element itself, so the
     class remove/add in app.js cannot restart it -> no flash.
   - DUST: static sparkle, never restarts.
   - GLARE: off. This is the light band that read as a flash. Set
     window.SG_GLARE = true before this file loads to bring it back,
     or flip GLARE below to true.
   - Every frame is decoded before it is shown; the previous one is held. */
(function () {
  'use strict';

  var GLARE = false;
  if (window.SG_GLARE) GLARE = true;

  var FADE = 450;
  if (typeof window.SG_FADE === 'number') FADE = window.SG_FADE;

  var css =
    '.stage__art.has-photo{animation:none!important}' +
    (GLARE
      ? '.stage__art.has-photo::before{display:block!important;opacity:.5!important;' +
        'animation:sgGlareV8 16s ease-in-out infinite!important}' +
        '@keyframes sgGlareV8{from{transform:translate3d(-55%,0,0)}to{transform:translate3d(55%,0,0)}}'
      : '.stage__art.has-photo::before{display:none!important;animation:none!important}') +
    '.stage__art.has-photo::after{display:block!important;animation:none!important;' +
      'opacity:.3!important;transform:none!important}' +
    '.sg-ghost{position:absolute;inset:0;pointer-events:none;' +
      'background-size:cover;background-position:center;background-repeat:no-repeat;' +
      'will-change:opacity}';

  var st = document.createElement('style');
  st.textContent = css;
  (document.head || document.documentElement).appendChild(st);

  /* ---- preload, keeping references alive ---- */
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

  /* ---- zoom on the element, immune to class churn ---- */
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

  function clearGhosts(art) {
    var gs = art.getElementsByClassName('sg-ghost');
    while (gs.length) gs[0].parentNode.removeChild(gs[0]);
  }

  /* old frame sits on top of art as a child, so it inherits the same zoom
     transform and lines up exactly. Fails safe: if it cannot be created the
     result is just a hard cut, never a blank or bright frame. */
  function fadeOld(art, oldUrl) {
    if (FADE <= 0 || !oldUrl || !art.animate) return;
    clearGhosts(art);
    var g;
    try {
      g = document.createElement('div');
      g.className = 'sg-ghost';
      g.style.backgroundImage = 'url("' + oldUrl + '")';
      art.appendChild(g);
      var a = g.animate([{ opacity: 1 }, { opacity: 0 }],
        { duration: FADE, easing: 'linear', fill: 'forwards' });
      var kill = function () { if (g.parentNode) g.parentNode.removeChild(g); };
      a.onfinish = kill;
      a.oncancel = kill;
      setTimeout(kill, FADE + 500);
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
      if (old && old !== u) fadeOld(art, old);
    }

    new MutationObserver(function () {
      if (busy) return;
      var u = urlOf(art.style.backgroundImage);
      if (!u) { shown = ''; wanted = ''; clearGhosts(art); return; }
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
