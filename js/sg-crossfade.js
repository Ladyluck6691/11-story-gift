/* v10: same transition as v9 (do not touch). Only the glare band changed:
   it is now wide and soft and takes ~9 s to cross, instead of a quick streak.
   - ZOOM: restarted on every frame, and also started for the very first
     picture, which arrives before this script attaches. Driven through
     WAAPI on the element, so the class churn in app.js cannot break it.
     A zoom restart is not a flash: it carries no blur and no brightness.
   - GLARE: the light band. Own layer inside .stage, under the captions,
     drifting across once every 16 s. Lives outside the art element,
     so app.js cannot restart it.
   - DUST: brought back as its own layer too, drifting and fading like
     before, instead of one flat picture.
   - NAPLYV: unchanged, 450 ms, old frame underneath. */
(function () {
  'use strict';

  var FADE = 450;
  if (typeof window.SG_FADE === 'number') FADE = window.SG_FADE;

  var ZOOM_MS = 15000;

  var st = document.createElement('style');
  st.textContent =
    '.stage__art.has-photo{animation:none!important}' +
    '.stage__art.has-photo::before{display:none!important;animation:none!important}' +
    '.stage__art.has-photo::after{display:none!important;animation:none!important}' +
    '.sg-ghost{position:absolute;inset:0;pointer-events:none;' +
      'background-size:cover;background-position:center;background-repeat:no-repeat;' +
      'will-change:opacity}' +
    '.sg-glare,.sg-dust{position:absolute;pointer-events:none;z-index:1;' +
      'mix-blend-mode:screen;will-change:transform,opacity}';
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

  /* ---- zoom ---- */
  function zoomStart(art) {
    if (!art.animate) return;
    if (art.__sgZoomAnim) { try { art.__sgZoomAnim.cancel(); } catch (e) {} }
    try {
      art.__sgZoomAnim = art.animate([
        { transform: 'scale(1.03) translate3d(0, 1%, 0)' },
        { transform: 'scale(1.06) translate3d(-0.22%, -0.15%, 0)', offset: 0.5 },
        { transform: 'scale(1.10) translate3d(0, -1.6%, 0)' }
      ], { duration: ZOOM_MS, iterations: Infinity, direction: 'alternate', easing: 'linear' });
    } catch (e) { art.__sgZoomAnim = null; }
  }

  /* ---- light band + sparkle, own layers inside .stage ---- */
  /* copied verbatim from css/sg-fx21.css .stage__art.has-photo::before */
  var GLARE_BG = 'linear-gradient(105deg, rgba(255,255,255,0) 42%, ' +
                 'rgba(255,236,205,.09) 50%, rgba(255,255,255,0) 58%)';

  var DUST_BG =
    'radial-gradient(circle 1.2px at 20% 78%, rgba(255,236,205,.55), rgba(255,236,205,0) 60%),' +
    'radial-gradient(circle 1px at 68% 61%, rgba(255,240,215,.42), rgba(255,240,215,0) 60%),' +
    'radial-gradient(circle 1.6px at 42% 34%, rgba(255,230,195,.34), rgba(255,230,195,0) 60%),' +
    'radial-gradient(circle .9px at 82% 23%, rgba(255,245,225,.40), rgba(255,245,225,0) 60%),' +
    'radial-gradient(circle 1.1px at 8% 47%, rgba(255,232,200,.30), rgba(255,232,200,0) 60%)';

  function kids(stage) {
    var out = { glare: null, dust: null };
    var n = stage.children;
    for (var i = 0; i < n.length; i++) {
      var c = n[i];
      if (c.className === 'sg-glare') out.glare = c;
      else if (c.className === 'sg-dust') out.dust = c;
    }
    return out;
  }

  /* original timing: 9s, 1s delay, one pass, -55% -> 55%, ease-in-out */
  function glareRun(g) {
    if (!g || !g.animate) return;
    if (g.__a) { try { g.__a.cancel(); } catch (e) {} }
    try {
      g.__a = g.animate([
        { transform: 'translate3d(-55%,0,0)' },
        { transform: 'translate3d(55%,0,0)' }
      ], { duration: 9000, delay: 1000, iterations: 1,
           easing: 'ease-in-out', fill: 'both' });
    } catch (e) { g.__a = null; }
  }

  function ensureLayers(art) {
    var stage = art.parentNode;
    if (!stage || !stage.children) return;
    var k = kids(stage);

    if (!k.glare) {
      var g = document.createElement('div');
      g.className = 'sg-glare';
      g.style.cssText = 'inset:-20% -50%;background:' + GLARE_BG;
      stage.appendChild(g);
      glareRun(g);
    } else {
      glareRun(k.glare);
    }

    if (!k.dust) {
      var d = document.createElement('div');
      d.className = 'sg-dust';
      d.style.cssText = 'inset:0;background-image:' + DUST_BG +
        ';background-repeat:no-repeat';
      stage.appendChild(d);
      try {
        d.animate([
          { opacity: 0,   transform: 'translate3d(0,6%,0)' },
          { opacity: .85, offset: 0.25 },
          { opacity: .50, offset: 0.70 },
          { opacity: .18, transform: 'translate3d(-1.5%,-9%,0)' }
        ], { duration: 14000, iterations: Infinity, easing: 'ease-in-out' });
      } catch (e) {}
    }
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

    /* first picture may already be in place before this script runs */
    ensureLayers(art);
    if (shown) zoomStart(art);

    function setBg(u) {
      busy = true;
      art.style.backgroundImage = u ? 'url("' + u + '")' : '';
      busy = false;
    }

    function commit(u) {
      var old = shown;
      setBg(u);
      shown = u;
      ensureLayers(art);
      zoomStart(art);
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
