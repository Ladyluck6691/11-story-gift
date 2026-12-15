/* v5: no blank frame, no flash, no doubling */
(function () {
  'use strict';

  var st = document.createElement('style');
  st.textContent =
    '.stage__art.has-photo{animation:none!important}' +
    '.stage__art.has-photo::before,.stage__art.has-photo::after{display:none!important;animation:none!important}';
  (document.head || document.documentElement).appendChild(st);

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

  function urlOf(str) {
    if (!str) return '';
    var m = /url\(["']?([^"')]+)["']?\)/.exec(str);
    return m ? m[1] : '';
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

    new MutationObserver(function () {
      if (busy) return;
      var u = urlOf(art.style.backgroundImage);
      if (!u) { shown = ''; wanted = ''; return; }
      if (u === shown && u === wanted) return;
      wanted = u;

      if (ready[u] === 1) { shown = u; return; }

      load(u);
      if (shown && urlOf(art.style.backgroundImage) !== shown) setBg(shown);

      var tries = 0;
      var tick = setInterval(function () {
        tries++;
        if (ready[u] === 1 || tries > 400) {
          clearInterval(tick);
          if (wanted === u && u !== shown) { setBg(u); shown = u; }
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
