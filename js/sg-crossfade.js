/* smooth scene transitions: kill fade-from-transparent, preload, ghost crossfade */
(function () {
  'use strict';

  /* 1. remove the 520ms fade-in from opacity 0 (that is what showed the flat background) */
  try {
    var st = document.createElement('style');
    st.textContent = '.stage__art.has-photo{animation:sgKen 15s linear infinite alternate,sgWarm 12s linear 300ms both !important}';
    (document.head || document.documentElement).appendChild(st);
  } catch (e) {}

  /* 2. preload every scene image so the next frame is already cached */
  var seen = {}, list = [];
  function collect(o, d) {
    if (!o || typeof o !== 'object' || d > 6) return;
    for (var k in o) {
      if (!Object.prototype.hasOwnProperty.call(o, k)) continue;
      var v = o[k];
      if (k === 'img' && typeof v === 'string') { if (!seen[v]) { seen[v] = 1; list.push(v); } }
      else if (v && typeof v === 'object') collect(v, d + 1);
    }
  }
  var started = false;
  function preload() {
    if (started) return;
    started = true;
    try { collect(window.DEMO, 0); collect(window.QUEST, 0); } catch (e) {}
    var i = 0;
    (function next() {
      if (i >= list.length) return;
      var im = new Image();
      im.onload = im.onerror = function () { next(); };
      im.src = 'assets/scenes/' + list[i++] + '.webp';
    })();
  }
  if (document.readyState === 'complete') preload();
  else window.addEventListener('load', preload);

  /* 3. keep the previous frame on top and dissolve it - no empty frame in between */
  var ghosts = new WeakMap();

  function urlFromStyle(str) {
    if (!str) return '';
    var m = /url\(["']?([^"')]+)["']?\)/.exec(str);
    return m ? m[1] : '';
  }

  function makeGhost(stage, url) {
    if (!stage || !url) return;

    var prev = ghosts.get(stage);
    if (prev && prev.parentNode) prev.parentNode.removeChild(prev);

    var g = document.createElement('div');
    g.className = 'stage__ghost';
    g.setAttribute('aria-hidden', 'true');
    g.style.cssText =
      'position:absolute;inset:0;z-index:2;pointer-events:none;' +
      'background-image:url("' + url + '");background-size:cover;' +
      'background-position:center;background-repeat:no-repeat;' +
      'transform:scale(1.03);transform-origin:50% 50%;opacity:1';
    g.style.setProperty('animation', 'none', 'important');

    stage.appendChild(g);
    ghosts.set(stage, g);

    var done = false;
    function remove() {
      if (done) return;
      done = true;
      if (g.parentNode) g.parentNode.removeChild(g);
    }

    requestAnimationFrame(function () {
      g.style.transition = 'opacity 620ms cubic-bezier(.4,0,.2,1)';
      g.style.opacity = '0';
    });
    g.addEventListener('transitionend', remove);
    setTimeout(remove, 800);
  }

  function attach(art) {
    if (!art || art.__sgSmooth) return;
    art.__sgSmooth = true;

    var mo = new MutationObserver(function (muts) {
      for (var i = 0; i < muts.length; i++) {
        var oldVal = muts[i].oldValue || '';
        var newVal = art.style.backgroundImage || '';
        if (oldVal === newVal) continue;
        var oldUrl = urlFromStyle(oldVal);
        if (!oldUrl || !newVal) continue;
        makeGhost(art.parentNode, oldUrl);
      }
    });
    mo.observe(art, { attributes: true, attributeOldValue: true, attributeFilter: ['style'] });
  }

  function scan() {
    var nodes = document.querySelectorAll('.stage__art');
    for (var i = 0; i < nodes.length; i++) attach(nodes[i]);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', scan);
  } else {
    scan();
  }
  new MutationObserver(scan).observe(document.documentElement, { childList: true, subtree: true });
})();
