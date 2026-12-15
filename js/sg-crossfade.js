/* v4: hard cut, no glow */
(function () {
  var st = document.createElement('style');
  st.textContent = '.stage__art.has-photo{animation:none!important;filter:none!important;transform:none!important;opacity:1!important}.stage__art.has-photo::before,.stage__art.has-photo::after{display:none!important;animation:none!important}';
  (document.head || document.documentElement).appendChild(st);
  var seen = {}, list = [];
  function walk(o, d) {
    if (!o || typeof o !== 'object' || d > 6) return;
    for (var k in o) {
      if (!Object.prototype.hasOwnProperty.call(o, k)) continue;
      var v = o[k];
      if (k === 'img' && typeof v === 'string') { if (!seen[v]) { seen[v] = 1; list.push(v); } }
      else if (v && typeof v === 'object') walk(v, d + 1);
    }
  }
  try { walk(window.DEMO, 0); walk(window.QUEST, 0); } catch (e) {}
  for (var i = 0; i < list.length; i++) {
    var im = new Image();
    if (im.decode) im.decode().catch(function () {});
    im.src = 'assets/scenes/' + list[i] + '.webp';
  }
})();
