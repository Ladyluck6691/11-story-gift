/* smooth scene transitions v2: clean cut, no ghost layer, no fade from transparent */
(function () {
  'use strict';

  try {
    var st = document.createElement('style');
    st.textContent = '.stage__art.has-photo{animation:sgKen 15s linear infinite alternate,sgWarm 12s linear 300ms both !important}';
    (document.head || document.documentElement).appendChild(st);
  } catch (e) {}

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
  try { collect(window.DEMO, 0); collect(window.QUEST, 0); } catch (e) {}

  for (var j = 0; j < list.length; j++) {
    var im = new Image();
    if (im.decode) im.decode().catch(function () {});
    im.src = 'assets/scenes/' + list[j] + '.webp';
  }
})();
